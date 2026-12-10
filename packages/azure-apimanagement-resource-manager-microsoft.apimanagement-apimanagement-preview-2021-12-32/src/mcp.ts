import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiCollection,
  type ApiContract,
  type AssociationContract,
  type ClientOptions,
  type EntityTagResult,
  type GatewayCertificateAuthorityCollection,
  type GatewayCertificateAuthorityContract,
  type GatewayCollection,
  type GatewayContract,
  type GatewayHostnameConfigurationCollection,
  type GatewayHostnameConfigurationContract,
  type GatewayKeyRegenerationRequestContract,
  type GatewayKeysContract,
  type GatewayTokenContract,
  type GatewayTokenRequestContract,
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

/** Semantic MCP server exposing every operation of the gateway service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-32";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const GATEWAY_BASE = `${SERVICE_BASE}/gateways/{gatewayId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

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
  .regex(/^[a-zA-Z0-9-._]+$/)
  .describe("Gateway entity identifier. Must be unique in the current API Management service instance");

const hostnameConfigurationIdSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("Gateway hostname configuration identifier");

const apiIdSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("API revision identifier or API identifier");

const certificateIdSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("Identifier of the certificate entity");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-12-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity, required for conditional updates and deletes");

const filterSchema = z.string().min(1).optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const gatewayFields = {
  ...serviceFields,
  gatewayId: gatewayIdSchema,
};

const hostnameConfigurationFields = {
  ...gatewayFields,
  hcId: hostnameConfigurationIdSchema,
};

const gatewayApiFields = {
  ...gatewayFields,
  apiId: apiIdSchema,
};

const certificateAuthorityFields = {
  ...gatewayFields,
  certificateId: certificateIdSchema,
};

const pagingFields = {
  $filter: filterSchema,
  $top: topSchema,
  $skip: skipSchema,
};

const gatewayListSchema = z.object({ ...serviceFields, ...pagingFields }).strict();
const gatewaySchema = z.object(gatewayFields).strict();
const gatewayWriteSchema = z.object({ ...gatewayFields, ifMatch: ifMatchSchema }).strict();
const hostnameConfigurationListSchema = z.object({ ...gatewayFields, ...pagingFields }).strict();
const hostnameConfigurationSchema = z.object(hostnameConfigurationFields).strict();
const hostnameConfigurationWriteSchema = z
  .object({ ...hostnameConfigurationFields, ifMatch: ifMatchSchema })
  .strict();
const gatewayApiListSchema = z.object({ ...gatewayFields, ...pagingFields }).strict();
const gatewayApiSchema = z.object(gatewayApiFields).strict();
const certificateAuthorityListSchema = z.object({ ...gatewayFields, ...pagingFields }).strict();
const certificateAuthoritySchema = z.object(certificateAuthorityFields).strict();
const certificateAuthorityWriteSchema = z
  .object({ ...certificateAuthorityFields, ifMatch: ifMatchSchema })
  .strict();

const locationDataSchema = z
  .object({
    name: z.string().min(1).describe("Azure region name"),
    city: z.string().optional().describe("City name"),
    district: z.string().optional().describe("District name"),
    countryOrRegion: z.string().optional().describe("Country or region name"),
  })
  .strict();

const gatewayBodySchema = z
  .object({
    properties: z
      .object({
        description: z.string().optional().describe("Gateway description"),
        locationData: locationDataSchema.optional().describe("Gateway resource location"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Gateway resource representation");

const hostnameConfigurationBodySchema = z
  .object({
    properties: z
      .object({
        hostname: z.string().min(1).optional().describe("Hostname value"),
        certificateId: z.string().min(1).optional().describe("Certificate identifier"),
        negotiateClientCertificate: z.boolean().optional().describe("Negotiate client certificate"),
        tls10Enabled: z.boolean().optional().describe("TLS 1.0 enabled"),
        tls11Enabled: z.boolean().optional().describe("TLS 1.1 enabled"),
        http2Enabled: z.boolean().optional().describe("HTTP/2 enabled"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Gateway hostname configuration representation");

const associationBodySchema = z
  .object({
    properties: z
      .object({ provisioningState: z.string().optional().describe("Provisioning state") })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Gateway/API association representation");

const certificateAuthorityBodySchema = z
  .object({
    properties: z
      .object({ isTrusted: z.boolean().optional().describe("Whether the certificate is trusted") })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Gateway certificate authority representation");

const keyRegenerationBodySchema = z
  .object({
    keyType: z.enum(["primary", "secondary"]).describe("Key type to regenerate"),
  })
  .strict();

const tokenRequestBodySchema = z
  .object({
    keyType: z.enum(["primary", "secondary"]).describe("Key type used to sign the token"),
    expiry: z.string().min(1).describe("Token expiry in ISO 8601 format"),
  })
  .strict();

const gatewayListKeysSchema = z.object(gatewayFields).strict();
const gatewayRegenerateKeySchema = z
  .object({ ...gatewayFields, body: keyRegenerationBodySchema })
  .strict();
const gatewayGenerateTokenSchema = z
  .object({ ...gatewayFields, body: tokenRequestBodySchema })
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

function optionsOf(parsed: { apiVersion?: string; ifMatch?: string }): {
  apiVersion?: string;
  ifMatch?: string;
} {
  return { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "gateway_list_by_service",
      description:
        "Lists a collection of gateways registered with the API Management service from GET .../service/{serviceName}/gateways, optionally filtered and paged.",
      method: "GET",
      path: `${SERVICE_BASE}/gateways`,
      operationId: "Gateway_ListByService",
      inputSchema: gatewayListSchema,
      handler: (input) =>
        run(gatewayListSchema, input, async (parsed): Promise<GatewayCollection> =>
          client.gatewayListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              $filter: parsed.$filter,
              $top: parsed.$top,
              $skip: parsed.$skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_get_entity_tag",
      description: "Gets the entity state (ETag) version of a gateway from HEAD .../gateways/{gatewayId}.",
      method: "HEAD",
      path: GATEWAY_BASE,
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
      description: "Gets the details of a gateway from GET .../gateways/{gatewayId}.",
      method: "GET",
      path: GATEWAY_BASE,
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
      description: "Creates or updates a gateway with PUT .../gateways/{gatewayId}.",
      method: "PUT",
      path: GATEWAY_BASE,
      operationId: "Gateway_CreateOrUpdate",
      inputSchema: gatewayWriteSchema.extend({ body: gatewayBodySchema }).strict(),
      handler: (input) =>
        run(
          gatewayWriteSchema.extend({ body: gatewayBodySchema }).strict(),
          input,
          async (parsed): Promise<GatewayContract> =>
            client.gatewayCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                gatewayId: parsed.gatewayId,
              },
              parsed.body,
              optionsOf(parsed)
            )
        ),
    },
    {
      name: "gateway_update",
      description: "Updates the details of a gateway with PATCH .../gateways/{gatewayId}.",
      method: "PATCH",
      path: GATEWAY_BASE,
      operationId: "Gateway_Update",
      inputSchema: gatewayWriteSchema.extend({ body: gatewayBodySchema }).strict(),
      handler: (input) =>
        run(
          gatewayWriteSchema.extend({ body: gatewayBodySchema }).strict(),
          input,
          async (parsed): Promise<GatewayContract> =>
            client.gatewayUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                gatewayId: parsed.gatewayId,
              },
              parsed.body,
              optionsOf(parsed)
            )
        ),
    },
    {
      name: "gateway_delete",
      description: "Deletes a gateway with DELETE .../gateways/{gatewayId}.",
      method: "DELETE",
      path: GATEWAY_BASE,
      operationId: "Gateway_Delete",
      inputSchema: gatewayWriteSchema,
      handler: (input) =>
        run(gatewayWriteSchema, input, async (parsed): Promise<string> => {
          await client.gatewayDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            optionsOf(parsed)
          );
          return "deleted";
        }),
    },
    {
      name: "gateway_list_keys",
      description: "Retrieves gateway keys from POST .../gateways/{gatewayId}/listKeys.",
      method: "POST",
      path: `${GATEWAY_BASE}/listKeys`,
      operationId: "Gateway_ListKeys",
      inputSchema: gatewayListKeysSchema,
      handler: (input) =>
        run(gatewayListKeysSchema, input, async (parsed): Promise<GatewayKeysContract> =>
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
      description: "Regenerates a gateway key with POST .../gateways/{gatewayId}/regenerateKey.",
      method: "POST",
      path: `${GATEWAY_BASE}/regenerateKey`,
      operationId: "Gateway_RegenerateKey",
      inputSchema: gatewayRegenerateKeySchema,
      handler: (input) =>
        run(gatewayRegenerateKeySchema, input, async (parsed): Promise<string> => {
          const body: GatewayKeyRegenerationRequestContract = { keyType: parsed.body.keyType };
          await client.gatewayRegenerateKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
          return "regenerated";
        }),
    },
    {
      name: "gateway_generate_token",
      description: "Gets the shared access authorization token for a gateway from POST .../gateways/{gatewayId}/generateToken.",
      method: "POST",
      path: `${GATEWAY_BASE}/generateToken`,
      operationId: "Gateway_GenerateToken",
      inputSchema: gatewayGenerateTokenSchema,
      handler: (input) =>
        run(gatewayGenerateTokenSchema, input, async (parsed): Promise<GatewayTokenContract> => {
          const body: GatewayTokenRequestContract = {
            keyType: parsed.body.keyType,
            expiry: parsed.body.expiry,
          };
          return client.gatewayGenerateToken(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "gateway_hostname_configuration_list_by_service",
      description:
        "Lists hostname configurations for a gateway from GET .../gateways/{gatewayId}/hostnameConfigurations.",
      method: "GET",
      path: `${GATEWAY_BASE}/hostnameConfigurations`,
      operationId: "GatewayHostnameConfiguration_ListByService",
      inputSchema: hostnameConfigurationListSchema,
      handler: (input) =>
        run(hostnameConfigurationListSchema, input, async (parsed): Promise<GatewayHostnameConfigurationCollection> =>
          client.gatewayHostnameConfigurationListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              $filter: parsed.$filter,
              $top: parsed.$top,
              $skip: parsed.$skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_get_entity_tag",
      description:
        "Checks that a hostname configuration exists and returns its ETag from HEAD .../hostnameConfigurations/{hcId}.",
      method: "HEAD",
      path: `${GATEWAY_BASE}/hostnameConfigurations/{hcId}`,
      operationId: "GatewayHostnameConfiguration_GetEntityTag",
      inputSchema: hostnameConfigurationSchema,
      handler: (input) =>
        run(hostnameConfigurationSchema, input, async (parsed): Promise<EntityTagResult> =>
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
      description: "Gets a hostname configuration from GET .../hostnameConfigurations/{hcId}.",
      method: "GET",
      path: `${GATEWAY_BASE}/hostnameConfigurations/{hcId}`,
      operationId: "GatewayHostnameConfiguration_Get",
      inputSchema: hostnameConfigurationSchema,
      handler: (input) =>
        run(hostnameConfigurationSchema, input, async (parsed): Promise<GatewayHostnameConfigurationContract> =>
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
      description: "Creates or updates a hostname configuration with PUT .../hostnameConfigurations/{hcId}.",
      method: "PUT",
      path: `${GATEWAY_BASE}/hostnameConfigurations/{hcId}`,
      operationId: "GatewayHostnameConfiguration_CreateOrUpdate",
      inputSchema: hostnameConfigurationWriteSchema.extend({ body: hostnameConfigurationBodySchema }).strict(),
      handler: (input) =>
        run(
          hostnameConfigurationWriteSchema.extend({ body: hostnameConfigurationBodySchema }).strict(),
          input,
          async (parsed): Promise<GatewayHostnameConfigurationContract> =>
            client.gatewayHostnameConfigurationCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                gatewayId: parsed.gatewayId,
                hcId: parsed.hcId,
              },
              parsed.body,
              optionsOf(parsed)
            )
        ),
    },
    {
      name: "gateway_hostname_configuration_delete",
      description: "Deletes a hostname configuration with DELETE .../hostnameConfigurations/{hcId}.",
      method: "DELETE",
      path: `${GATEWAY_BASE}/hostnameConfigurations/{hcId}`,
      operationId: "GatewayHostnameConfiguration_Delete",
      inputSchema: hostnameConfigurationWriteSchema,
      handler: (input) =>
        run(hostnameConfigurationWriteSchema, input, async (parsed): Promise<string> => {
          await client.gatewayHostnameConfigurationDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              hcId: parsed.hcId,
            },
            optionsOf(parsed)
          );
          return "deleted";
        }),
    },
    {
      name: "gateway_api_list_by_service",
      description: "Lists the APIs associated with a gateway from GET .../gateways/{gatewayId}/apis.",
      method: "GET",
      path: `${GATEWAY_BASE}/apis`,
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
              $filter: parsed.$filter,
              $top: parsed.$top,
              $skip: parsed.$skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_api_get_entity_tag",
      description: "Checks that an API is associated with a gateway from HEAD .../apis/{apiId}.",
      method: "HEAD",
      path: `${GATEWAY_BASE}/apis/{apiId}`,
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
      description: "Adds an API to a gateway with PUT .../apis/{apiId}.",
      method: "PUT",
      path: `${GATEWAY_BASE}/apis/{apiId}`,
      operationId: "GatewayApi_CreateOrUpdate",
      inputSchema: gatewayApiSchema.extend({ body: associationBodySchema }).strict(),
      handler: (input) =>
        run(
          gatewayApiSchema.extend({ body: associationBodySchema }).strict(),
          input,
          async (parsed): Promise<ApiContract> => {
            const body: AssociationContract = parsed.body;
            return client.gatewayApiCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                gatewayId: parsed.gatewayId,
                apiId: parsed.apiId,
              },
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "gateway_api_delete",
      description: "Deletes an API from a gateway with DELETE .../apis/{apiId}.",
      method: "DELETE",
      path: `${GATEWAY_BASE}/apis/{apiId}`,
      operationId: "GatewayApi_Delete",
      inputSchema: gatewayApiSchema,
      handler: (input) =>
        run(gatewayApiSchema, input, async (parsed): Promise<string> => {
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
          return "deleted";
        }),
    },
    {
      name: "gateway_certificate_authority_list_by_service",
      description:
        "Lists certificate authorities for a gateway from GET .../gateways/{gatewayId}/certificateAuthorities.",
      method: "GET",
      path: `${GATEWAY_BASE}/certificateAuthorities`,
      operationId: "GatewayCertificateAuthority_ListByService",
      inputSchema: certificateAuthorityListSchema,
      handler: (input) =>
        run(certificateAuthorityListSchema, input, async (parsed): Promise<GatewayCertificateAuthorityCollection> =>
          client.gatewayCertificateAuthorityListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              $filter: parsed.$filter,
              $top: parsed.$top,
              $skip: parsed.$skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_certificate_authority_get_entity_tag",
      description:
        "Checks whether a certificate is assigned to a gateway from HEAD .../certificateAuthorities/{certificateId}.",
      method: "HEAD",
      path: `${GATEWAY_BASE}/certificateAuthorities/{certificateId}`,
      operationId: "GatewayCertificateAuthority_GetEntityTag",
      inputSchema: certificateAuthoritySchema,
      handler: (input) =>
        run(certificateAuthoritySchema, input, async (parsed): Promise<EntityTagResult> =>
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
      description: "Gets an assigned certificate authority from GET .../certificateAuthorities/{certificateId}.",
      method: "GET",
      path: `${GATEWAY_BASE}/certificateAuthorities/{certificateId}`,
      operationId: "GatewayCertificateAuthority_Get",
      inputSchema: certificateAuthoritySchema,
      handler: (input) =>
        run(certificateAuthoritySchema, input, async (parsed): Promise<GatewayCertificateAuthorityContract> =>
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
      description:
        "Assigns a certificate authority to a gateway with PUT .../certificateAuthorities/{certificateId}.",
      method: "PUT",
      path: `${GATEWAY_BASE}/certificateAuthorities/{certificateId}`,
      operationId: "GatewayCertificateAuthority_CreateOrUpdate",
      inputSchema: certificateAuthorityWriteSchema.extend({ body: certificateAuthorityBodySchema }).strict(),
      handler: (input) =>
        run(
          certificateAuthorityWriteSchema.extend({ body: certificateAuthorityBodySchema }).strict(),
          input,
          async (parsed): Promise<GatewayCertificateAuthorityContract> =>
            client.gatewayCertificateAuthorityCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                gatewayId: parsed.gatewayId,
                certificateId: parsed.certificateId,
              },
              parsed.body,
              optionsOf(parsed)
            )
        ),
    },
    {
      name: "gateway_certificate_authority_delete",
      description:
        "Removes a certificate authority from a gateway with DELETE .../certificateAuthorities/{certificateId}.",
      method: "DELETE",
      path: `${GATEWAY_BASE}/certificateAuthorities/{certificateId}`,
      operationId: "GatewayCertificateAuthority_Delete",
      inputSchema: certificateAuthorityWriteSchema,
      handler: (input) =>
        run(certificateAuthorityWriteSchema, input, async (parsed): Promise<string> => {
          await client.gatewayCertificateAuthorityDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              certificateId: parsed.certificateId,
            },
            optionsOf(parsed)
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
