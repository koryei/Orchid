import { z } from "zod";
import { ApiError, OrchidClient, type ListOptions, type ResourceBody } from "./client";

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

/** Semantic MCP server exposing every operation of the Gateway service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-26";
const SERVER_VERSION = "2021-01-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GATEWAYS_PATH = `${SERVICE_PATH}/gateways`;
const GATEWAY_PATH = `${GATEWAYS_PATH}/{gatewayId}`;
const HOSTNAMES_PATH = `${GATEWAY_PATH}/hostnameConfigurations`;
const HOSTNAME_PATH = `${HOSTNAMES_PATH}/{hcId}`;
const GATEWAY_APIS_PATH = `${GATEWAY_PATH}/apis`;
const GATEWAY_API_PATH = `${GATEWAY_APIS_PATH}/{apiId}`;
const AUTHORITIES_PATH = `${GATEWAY_PATH}/certificateAuthorities`;
const AUTHORITY_PATH = `${AUTHORITIES_PATH}/{certificateId}`;

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Resource group containing the API Management service");
const serviceName = z.string().min(1).describe("API Management service instance name");
const gatewayId = z.string().min(1).describe("Gateway identifier");
const hcId = z.string().min(1).describe("Gateway hostname configuration identifier");
const apiId = z.string().min(1).describe("API identifier");
const certificateId = z.string().min(1).describe("Certificate authority identifier");
const ifMatch = z.string().min(1).describe("ETag of the entity for optimistic concurrency (If-Match)");
const ifMatchOptional = z.string().min(1).optional().describe("Optional ETag (If-Match)");
const filter = z.string().min(1).optional().describe("OData $filter expression");
const top = z.number().int().min(1).optional().describe("OData $top page size");
const skip = z.number().int().min(0).optional().describe("OData $skip offset");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Override the api-version query parameter (default 2021-01-01-preview)");
const body = z.record(z.unknown()).describe("JSON resource payload");

const serviceObject = { subscriptionId, resourceGroupName, serviceName };
const gatewayObject = { ...serviceObject, gatewayId };

const listSchema = z
  .object({ ...serviceObject, filter, top, skip, apiVersion })
  .strict();

const gatewayGetSchema = z.object({ ...gatewayObject, apiVersion }).strict();

const gatewayBodySchema = z
  .object({ ...gatewayObject, body, ifMatch: ifMatchOptional, apiVersion })
  .strict();

const gatewayUpdateSchema = z
  .object({ ...gatewayObject, body, ifMatch, apiVersion })
  .strict();

const gatewayDeleteSchema = z
  .object({ ...gatewayObject, ifMatch, apiVersion })
  .strict();

const regenerateKeySchema = z
  .object({ ...gatewayObject, body, apiVersion })
  .strict();

const hostnameListSchema = z
  .object({ ...gatewayObject, filter, top, skip, apiVersion })
  .strict();

const hostnameGetSchema = z
  .object({ ...gatewayObject, hcId, apiVersion })
  .strict();

const hostnameBodySchema = z
  .object({ ...gatewayObject, hcId, body, ifMatch: ifMatchOptional, apiVersion })
  .strict();

const hostnameDeleteSchema = z
  .object({ ...gatewayObject, hcId, ifMatch, apiVersion })
  .strict();

const gatewayApiListSchema = z
  .object({ ...gatewayObject, filter, top, skip, apiVersion })
  .strict();

const gatewayApiGetSchema = z
  .object({ ...gatewayObject, apiId, apiVersion })
  .strict();

const gatewayApiPutSchema = z
  .object({ ...gatewayObject, apiId, body: body.optional(), apiVersion })
  .strict();

const certificateListSchema = z
  .object({ ...gatewayObject, filter, top, skip, apiVersion })
  .strict();

const certificateGetSchema = z
  .object({ ...gatewayObject, certificateId, apiVersion })
  .strict();

const certificateBodySchema = z
  .object({ ...gatewayObject, certificateId, body, ifMatch: ifMatchOptional, apiVersion })
  .strict();

const certificateDeleteSchema = z
  .object({ ...gatewayObject, certificateId, ifMatch, apiVersion })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

function listOptions(parsed: { filter?: string; top?: number; skip?: number }): ListOptions {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "gateway_list_by_service",
      description: `Lists a collection of gateways registered with the API Management service instance (GET ${GATEWAYS_PATH}).`,
      method: "GET",
      path: GATEWAYS_PATH,
      operationId: "Gateway_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.gatewayListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            listOptions(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_get_entity_tag",
      description: `Gets the entity state (Etag) version of the gateway (HEAD ${GATEWAY_PATH}).`,
      method: "HEAD",
      path: GATEWAY_PATH,
      operationId: "Gateway_GetEntityTag",
      inputSchema: gatewayGetSchema,
      handler: (input) =>
        run(gatewayGetSchema, input, async (parsed) =>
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
      description: `Gets the details of the gateway specified by its identifier (GET ${GATEWAY_PATH}).`,
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "Gateway_Get",
      inputSchema: gatewayGetSchema,
      handler: (input) =>
        run(gatewayGetSchema, input, async (parsed) =>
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
      description: `Creates or updates a gateway to be used in the API Management instance (PUT ${GATEWAY_PATH}).`,
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "Gateway_CreateOrUpdate",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(gatewayBodySchema, input, async (parsed) =>
          client.gatewayCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            parsed.body as ResourceBody,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_update",
      description: `Updates the details of the gateway specified by its identifier (PATCH ${GATEWAY_PATH}).`,
      method: "PATCH",
      path: GATEWAY_PATH,
      operationId: "Gateway_Update",
      inputSchema: gatewayUpdateSchema,
      handler: (input) =>
        run(gatewayUpdateSchema, input, async (parsed) =>
          client.gatewayUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            parsed.body as ResourceBody,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_delete",
      description: `Deletes the specified gateway (DELETE ${GATEWAY_PATH}).`,
      method: "DELETE",
      path: GATEWAY_PATH,
      operationId: "Gateway_Delete",
      inputSchema: gatewayDeleteSchema,
      handler: (input) =>
        run(gatewayDeleteSchema, input, async (parsed) =>
          client.gatewayDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_list_keys",
      description: `Retrieves the gateway keys (POST ${GATEWAY_PATH}/listKeys).`,
      method: "POST",
      path: `${GATEWAY_PATH}/listKeys`,
      operationId: "Gateway_ListKeys",
      inputSchema: gatewayGetSchema,
      handler: (input) =>
        run(gatewayGetSchema, input, async (parsed) =>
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
      description: `Regenerates the specified gateway key, invalidating tokens created with it (POST ${GATEWAY_PATH}/regenerateKey).`,
      method: "POST",
      path: `${GATEWAY_PATH}/regenerateKey`,
      operationId: "Gateway_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed) =>
          client.gatewayRegenerateKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            parsed.body as ResourceBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_generate_token",
      description: `Gets the shared access authorization token for the gateway (POST ${GATEWAY_PATH}/generateToken).`,
      method: "POST",
      path: `${GATEWAY_PATH}/generateToken`,
      operationId: "Gateway_GenerateToken",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed) =>
          client.gatewayGenerateToken(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            parsed.body as ResourceBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_list_by_service",
      description: `Lists hostname configurations for the specified gateway (GET ${HOSTNAMES_PATH}).`,
      method: "GET",
      path: HOSTNAMES_PATH,
      operationId: "GatewayHostnameConfiguration_ListByService",
      inputSchema: hostnameListSchema,
      handler: (input) =>
        run(hostnameListSchema, input, async (parsed) =>
          client.gatewayHostnameConfigurationListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            listOptions(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_get_entity_tag",
      description: `Checks that a hostname configuration exists for the gateway (HEAD ${HOSTNAME_PATH}).`,
      method: "HEAD",
      path: HOSTNAME_PATH,
      operationId: "GatewayHostnameConfiguration_GetEntityTag",
      inputSchema: hostnameGetSchema,
      handler: (input) =>
        run(hostnameGetSchema, input, async (parsed) =>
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
      description: `Gets the details of a gateway hostname configuration (GET ${HOSTNAME_PATH}).`,
      method: "GET",
      path: HOSTNAME_PATH,
      operationId: "GatewayHostnameConfiguration_Get",
      inputSchema: hostnameGetSchema,
      handler: (input) =>
        run(hostnameGetSchema, input, async (parsed) =>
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
      description: `Creates or updates a hostname configuration for a gateway (PUT ${HOSTNAME_PATH}).`,
      method: "PUT",
      path: HOSTNAME_PATH,
      operationId: "GatewayHostnameConfiguration_CreateOrUpdate",
      inputSchema: hostnameBodySchema,
      handler: (input) =>
        run(hostnameBodySchema, input, async (parsed) =>
          client.gatewayHostnameConfigurationCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              hcId: parsed.hcId,
            },
            parsed.body as ResourceBody,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_hostname_configuration_delete",
      description: `Deletes a hostname configuration from the gateway (DELETE ${HOSTNAME_PATH}).`,
      method: "DELETE",
      path: HOSTNAME_PATH,
      operationId: "GatewayHostnameConfiguration_Delete",
      inputSchema: hostnameDeleteSchema,
      handler: (input) =>
        run(hostnameDeleteSchema, input, async (parsed) =>
          client.gatewayHostnameConfigurationDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              hcId: parsed.hcId,
            },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_api_list_by_service",
      description: `Lists the APIs associated with a gateway (GET ${GATEWAY_APIS_PATH}).`,
      method: "GET",
      path: GATEWAY_APIS_PATH,
      operationId: "GatewayApi_ListByService",
      inputSchema: gatewayApiListSchema,
      handler: (input) =>
        run(gatewayApiListSchema, input, async (parsed) =>
          client.gatewayApiListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            listOptions(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_api_get_entity_tag",
      description: `Checks that an API is associated with the gateway (HEAD ${GATEWAY_API_PATH}).`,
      method: "HEAD",
      path: GATEWAY_API_PATH,
      operationId: "GatewayApi_GetEntityTag",
      inputSchema: gatewayApiGetSchema,
      handler: (input) =>
        run(gatewayApiGetSchema, input, async (parsed) =>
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
      description: `Adds an API to the specified gateway (PUT ${GATEWAY_API_PATH}).`,
      method: "PUT",
      path: GATEWAY_API_PATH,
      operationId: "GatewayApi_CreateOrUpdate",
      inputSchema: gatewayApiPutSchema,
      handler: (input) =>
        run(gatewayApiPutSchema, input, async (parsed) =>
          client.gatewayApiCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              apiId: parsed.apiId,
            },
            (parsed.body ?? {}) as ResourceBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_api_delete",
      description: `Deletes the specified API from the gateway (DELETE ${GATEWAY_API_PATH}).`,
      method: "DELETE",
      path: GATEWAY_API_PATH,
      operationId: "GatewayApi_Delete",
      inputSchema: gatewayApiGetSchema,
      handler: (input) =>
        run(gatewayApiGetSchema, input, async (parsed) =>
          client.gatewayApiDelete(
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
      name: "gateway_certificate_authority_list_by_service",
      description: `Lists certificate authorities for the gateway (GET ${AUTHORITIES_PATH}).`,
      method: "GET",
      path: AUTHORITIES_PATH,
      operationId: "GatewayCertificateAuthority_ListByService",
      inputSchema: certificateListSchema,
      handler: (input) =>
        run(certificateListSchema, input, async (parsed) =>
          client.gatewayCertificateAuthorityListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
            },
            listOptions(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_certificate_authority_get_entity_tag",
      description: `Checks if a certificate is assigned to the gateway as certificate authority (HEAD ${AUTHORITY_PATH}).`,
      method: "HEAD",
      path: AUTHORITY_PATH,
      operationId: "GatewayCertificateAuthority_GetEntityTag",
      inputSchema: certificateGetSchema,
      handler: (input) =>
        run(certificateGetSchema, input, async (parsed) =>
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
      description: `Gets the assigned gateway certificate authority details (GET ${AUTHORITY_PATH}).`,
      method: "GET",
      path: AUTHORITY_PATH,
      operationId: "GatewayCertificateAuthority_Get",
      inputSchema: certificateGetSchema,
      handler: (input) =>
        run(certificateGetSchema, input, async (parsed) =>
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
      description: `Assigns a certificate to the gateway as certificate authority (PUT ${AUTHORITY_PATH}).`,
      method: "PUT",
      path: AUTHORITY_PATH,
      operationId: "GatewayCertificateAuthority_CreateOrUpdate",
      inputSchema: certificateBodySchema,
      handler: (input) =>
        run(certificateBodySchema, input, async (parsed) =>
          client.gatewayCertificateAuthorityCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              certificateId: parsed.certificateId,
            },
            parsed.body as ResourceBody,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "gateway_certificate_authority_delete",
      description: `Removes the relationship between a certificate authority and the gateway (DELETE ${AUTHORITY_PATH}).`,
      method: "DELETE",
      path: AUTHORITY_PATH,
      operationId: "GatewayCertificateAuthority_Delete",
      inputSchema: certificateDeleteSchema,
      handler: (input) =>
        run(certificateDeleteSchema, input, async (parsed) =>
          client.gatewayCertificateAuthorityDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              gatewayId: parsed.gatewayId,
              certificateId: parsed.certificateId,
            },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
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
