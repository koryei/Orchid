import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiContract,
  type ClientOptions,
  type EntityTag,
  type GatewayCertificateAuthorityContract,
  type GatewayContract,
  type GatewayHostnameConfigurationContract,
  type GatewayKeysContract,
  type GatewayTokenContract,
  type JsonObject,
} from "./client";
import { listQuery, serviceScope } from "./scope-fragment";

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

/** Semantic MCP server exposing every operation of the Azure APIM Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-28";
const SERVER_VERSION = "0.0.1";

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GATEWAYS = `${SERVICE}/gateways`;
const GATEWAY = `${GATEWAYS}/{gatewayId}`;
const HOSTNAME_CONFIGURATIONS = `${GATEWAY}/hostnameConfigurations`;
const HOSTNAME_CONFIGURATION = `${HOSTNAME_CONFIGURATIONS}/{hcId}`;
const GATEWAY_APIS = `${GATEWAY}/apis`;
const GATEWAY_API = `${GATEWAY_APIS}/{apiId}`;
const CERTIFICATE_AUTHORITIES = `${GATEWAY}/certificateAuthorities`;
const CERTIFICATE_AUTHORITY = `${CERTIFICATE_AUTHORITIES}/{certificateId}`;

const subscriptionIdField = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupNameField = z.string().min(1).describe("Resource group containing the API Management service");
const serviceNameField = z.string().min(1).describe("API Management service instance name");
const gatewayIdField = z.string().min(1).describe("Gateway entity identifier");
const hcIdField = z.string().min(1).describe("Hostname configuration identifier");
const apiIdField = z.string().min(1).describe("API identifier");
const certificateIdField = z.string().min(1).describe("Certificate entity identifier");
const ifMatchField = z.string().min(1).describe("ETag of the current entity state");
const filterField = z.string().min(1).describe("OData $filter expression");
const topField = z.number().int().positive().describe("OData $top page size");
const skipField = z.number().int().nonnegative().describe("OData $skip offset");
const bodyField = z.record(z.unknown()).describe("Request payload object");
const keyTypeField = z.enum(["primary", "secondary"]).describe("Gateway key kind");

const scopeShape = {
  subscriptionId: subscriptionIdField,
  resourceGroupName: resourceGroupNameField,
  serviceName: serviceNameField,
};

const listShape = {
  filter: filterField.optional(),
  top: topField.optional(),
  skip: skipField.optional(),
};

const listSchema = z.object({ ...scopeShape, ...listShape }).strict();
const gatewaySchema = z.object({ ...scopeShape, gatewayId: gatewayIdField }).strict();
const gatewayListSchema = z.object({ ...scopeShape, gatewayId: gatewayIdField, ...listShape }).strict();
const gatewayBodySchema = z
  .object({ ...scopeShape, gatewayId: gatewayIdField, body: bodyField, ifMatch: ifMatchField.optional() })
  .strict();
const gatewayUpdateSchema = gatewayBodySchema.extend({ ifMatch: ifMatchField });
const gatewayIfMatchSchema = z.object({ ...scopeShape, gatewayId: gatewayIdField, ifMatch: ifMatchField }).strict();
const gatewayKeySchema = z.object({ ...scopeShape, gatewayId: gatewayIdField, keyType: keyTypeField }).strict();
const gatewayTokenSchema = z
  .object({
    ...scopeShape,
    gatewayId: gatewayIdField,
    keyType: keyTypeField,
    expiry: z.string().min(1).optional().describe("ISO-8601 token expiry"),
  })
  .strict();
const hostnameSchema = z.object({ ...scopeShape, gatewayId: gatewayIdField, hcId: hcIdField }).strict();
const hostnameListSchema = z.object({ ...scopeShape, gatewayId: gatewayIdField, ...listShape }).strict();
const hostnameBodySchema = z
  .object({
    ...scopeShape,
    gatewayId: gatewayIdField,
    hcId: hcIdField,
    body: bodyField,
    ifMatch: ifMatchField.optional(),
  })
  .strict();
const hostnameIfMatchSchema = z
  .object({ ...scopeShape, gatewayId: gatewayIdField, hcId: hcIdField, ifMatch: ifMatchField })
  .strict();
const apiSchema = z.object({ ...scopeShape, gatewayId: gatewayIdField, apiId: apiIdField }).strict();
const apiListSchema = z.object({ ...scopeShape, gatewayId: gatewayIdField, ...listShape }).strict();
const apiBodySchema = z
  .object({ ...scopeShape, gatewayId: gatewayIdField, apiId: apiIdField, body: bodyField.optional() })
  .strict();
const certificateSchema = z
  .object({ ...scopeShape, gatewayId: gatewayIdField, certificateId: certificateIdField })
  .strict();
const certificateListSchema = z.object({ ...scopeShape, gatewayId: gatewayIdField, ...listShape }).strict();
const certificateBodySchema = z
  .object({
    ...scopeShape,
    gatewayId: gatewayIdField,
    certificateId: certificateIdField,
    body: bodyField,
    ifMatch: ifMatchField.optional(),
  })
  .strict();
const certificateIfMatchSchema = z
  .object({ ...scopeShape, gatewayId: gatewayIdField, certificateId: certificateIdField, ifMatch: ifMatchField })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function okResult(): McpToolResult {
  return { content: [{ type: "text", text: JSON.stringify({ ok: true }) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return Promise.resolve(errorResult(parsed.error));
  }
  const value = parsed.data as z.infer<Schema>;
  return execute(value).then(
    (out) => textResult(out),
    (error: unknown) => errorResult(error)
  );
}

function runVoid<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<void>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return Promise.resolve(errorResult(parsed.error));
  }
  const value = parsed.data as z.infer<Schema>;
  return execute(value).then(
    () => okResult(),
    (error: unknown) => errorResult(error)
  );
}

function asGateway(body: Record<string, unknown>): GatewayContract {
  return body;
}

function asHostnameConfiguration(body: Record<string, unknown>): GatewayHostnameConfigurationContract {
  return body;
}

function asCertificateAuthority(body: Record<string, unknown>): GatewayCertificateAuthorityContract {
  return body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "gateway_list_by_service",
      description: "Lists a collection of gateways registered with the service instance.",
      method: "GET",
      path: GATEWAYS,
      operationId: "Gateway_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (p): Promise<JsonObject> => client.gatewaysList(serviceScope(p), listQuery(p))),
    },
    {
      name: "gateway_get_entity_tag",
      description: "Gets the entity state (ETag) version of the Gateway specified by its identifier.",
      method: "HEAD",
      path: GATEWAY,
      operationId: "Gateway_GetEntityTag",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p): Promise<EntityTag> => client.gatewayGetEntityTag(serviceScope(p), p.gatewayId)),
    },
    {
      name: "gateway_get",
      description: "Gets the details of the Gateway specified by its identifier.",
      method: "GET",
      path: GATEWAY,
      operationId: "Gateway_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (p): Promise<GatewayContract> => client.gatewayGet(serviceScope(p), p.gatewayId)),
    },
    {
      name: "gateway_create_or_update",
      description: "Creates or updates a Gateway to be used in the API Management instance.",
      method: "PUT",
      path: GATEWAY,
      operationId: "Gateway_CreateOrUpdate",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(
          gatewayBodySchema,
          input,
          (p): Promise<GatewayContract> =>
            client.gatewayCreateOrUpdate(serviceScope(p), p.gatewayId, asGateway(p.body), p.ifMatch)
        ),
    },
    {
      name: "gateway_update",
      description: "Updates the details of the gateway specified by its identifier.",
      method: "PATCH",
      path: GATEWAY,
      operationId: "Gateway_Update",
      inputSchema: gatewayUpdateSchema,
      handler: (input) =>
        run(
          gatewayUpdateSchema,
          input,
          (p): Promise<GatewayContract> =>
            client.gatewayUpdate(serviceScope(p), p.gatewayId, asGateway(p.body), p.ifMatch)
        ),
    },
    {
      name: "gateway_delete",
      description: "Deletes the specified Gateway.",
      method: "DELETE",
      path: GATEWAY,
      operationId: "Gateway_Delete",
      inputSchema: gatewayIfMatchSchema,
      handler: (input) =>
        runVoid(gatewayIfMatchSchema, input, (p): Promise<void> =>
          client.gatewayDelete(serviceScope(p), p.gatewayId, p.ifMatch)
        ),
    },
    {
      name: "gateway_list_keys",
      description: "Retrieves the gateway keys.",
      method: "POST",
      path: `${GATEWAY}/listKeys`,
      operationId: "Gateway_ListKeys",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(
          gatewaySchema,
          input,
          (p): Promise<GatewayKeysContract> => client.gatewayListKeys(serviceScope(p), p.gatewayId)
        ),
    },
    {
      name: "gateway_regenerate_key",
      description: "Regenerates the specified gateway key, invalidating any tokens created with it.",
      method: "POST",
      path: `${GATEWAY}/regenerateKey`,
      operationId: "Gateway_RegenerateKey",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        runVoid(gatewayKeySchema, input, (p): Promise<void> =>
          client.gatewayRegenerateKey(serviceScope(p), p.gatewayId, { keyType: p.keyType })
        ),
    },
    {
      name: "gateway_generate_token",
      description: "Gets the shared access authorization token for the gateway.",
      method: "POST",
      path: `${GATEWAY}/generateToken`,
      operationId: "Gateway_GenerateToken",
      inputSchema: gatewayTokenSchema,
      handler: (input) =>
        run(
          gatewayTokenSchema,
          input,
          (p): Promise<GatewayTokenContract> =>
            client.gatewayGenerateToken(serviceScope(p), p.gatewayId, { keyType: p.keyType, expiry: p.expiry })
        ),
    },
    {
      name: "gateway_hostname_configuration_list_by_service",
      description: "Lists the collection of hostname configurations for the specified gateway.",
      method: "GET",
      path: HOSTNAME_CONFIGURATIONS,
      operationId: "GatewayHostnameConfiguration_ListByService",
      inputSchema: hostnameListSchema,
      handler: (input) =>
        run(
          hostnameListSchema,
          input,
          (p): Promise<JsonObject> => client.gatewayHostnameConfigurationsList(serviceScope(p), p.gatewayId, listQuery(p))
        ),
    },
    {
      name: "gateway_hostname_configuration_get_entity_tag",
      description: "Checks that the hostname configuration entity exists for the specified Gateway.",
      method: "HEAD",
      path: HOSTNAME_CONFIGURATION,
      operationId: "GatewayHostnameConfiguration_GetEntityTag",
      inputSchema: hostnameSchema,
      handler: (input) =>
        run(
          hostnameSchema,
          input,
          (p): Promise<EntityTag> =>
            client.gatewayHostnameConfigurationGetEntityTag(serviceScope(p), p.gatewayId, p.hcId)
        ),
    },
    {
      name: "gateway_hostname_configuration_get",
      description: "Get details of a hostname configuration.",
      method: "GET",
      path: HOSTNAME_CONFIGURATION,
      operationId: "GatewayHostnameConfiguration_Get",
      inputSchema: hostnameSchema,
      handler: (input) =>
        run(
          hostnameSchema,
          input,
          (p): Promise<GatewayHostnameConfigurationContract> =>
            client.gatewayHostnameConfigurationGet(serviceScope(p), p.gatewayId, p.hcId)
        ),
    },
    {
      name: "gateway_hostname_configuration_create_or_update",
      description: "Creates or updates a hostname configuration for a Gateway.",
      method: "PUT",
      path: HOSTNAME_CONFIGURATION,
      operationId: "GatewayHostnameConfiguration_CreateOrUpdate",
      inputSchema: hostnameBodySchema,
      handler: (input) =>
        run(
          hostnameBodySchema,
          input,
          (p): Promise<GatewayHostnameConfigurationContract> =>
            client.gatewayHostnameConfigurationCreateOrUpdate(
              serviceScope(p),
              p.gatewayId,
              p.hcId,
              asHostnameConfiguration(p.body),
              p.ifMatch
            )
        ),
    },
    {
      name: "gateway_hostname_configuration_delete",
      description: "Deletes the specified hostname configuration from the specified Gateway.",
      method: "DELETE",
      path: HOSTNAME_CONFIGURATION,
      operationId: "GatewayHostnameConfiguration_Delete",
      inputSchema: hostnameIfMatchSchema,
      handler: (input) =>
        runVoid(hostnameIfMatchSchema, input, (p): Promise<void> =>
          client.gatewayHostnameConfigurationDelete(serviceScope(p), p.gatewayId, p.hcId, p.ifMatch)
        ),
    },
    {
      name: "gateway_api_list_by_service",
      description: "Lists a collection of the APIs associated with a gateway.",
      method: "GET",
      path: GATEWAY_APIS,
      operationId: "GatewayApi_ListByService",
      inputSchema: apiListSchema,
      handler: (input) =>
        run(
          apiListSchema,
          input,
          (p): Promise<JsonObject> => client.gatewayApisList(serviceScope(p), p.gatewayId, listQuery(p))
        ),
    },
    {
      name: "gateway_api_get_entity_tag",
      description: "Checks that the API entity is associated with the Gateway entity.",
      method: "HEAD",
      path: GATEWAY_API,
      operationId: "GatewayApi_GetEntityTag",
      inputSchema: apiSchema,
      handler: (input) =>
        run(
          apiSchema,
          input,
          (p): Promise<EntityTag> => client.gatewayApiGetEntityTag(serviceScope(p), p.gatewayId, p.apiId)
        ),
    },
    {
      name: "gateway_api_create_or_update",
      description: "Adds an API to the specified Gateway.",
      method: "PUT",
      path: GATEWAY_API,
      operationId: "GatewayApi_CreateOrUpdate",
      inputSchema: apiBodySchema,
      handler: (input) =>
        run(
          apiBodySchema,
          input,
          (p): Promise<ApiContract> =>
            client.gatewayApiCreateOrUpdate(serviceScope(p), p.gatewayId, p.apiId, p.body ?? {})
        ),
    },
    {
      name: "gateway_api_delete",
      description: "Deletes the specified API from the specified Gateway.",
      method: "DELETE",
      path: GATEWAY_API,
      operationId: "GatewayApi_Delete",
      inputSchema: apiSchema,
      handler: (input) =>
        runVoid(apiSchema, input, (p): Promise<void> =>
          client.gatewayApiDelete(serviceScope(p), p.gatewayId, p.apiId)
        ),
    },
    {
      name: "gateway_certificate_authority_list_by_service",
      description: "Lists the collection of Certificate Authorities for the specified Gateway entity.",
      method: "GET",
      path: CERTIFICATE_AUTHORITIES,
      operationId: "GatewayCertificateAuthority_ListByService",
      inputSchema: certificateListSchema,
      handler: (input) =>
        run(
          certificateListSchema,
          input,
          (p): Promise<JsonObject> =>
            client.gatewayCertificateAuthoritiesList(serviceScope(p), p.gatewayId, listQuery(p))
        ),
    },
    {
      name: "gateway_certificate_authority_get_entity_tag",
      description: "Checks if the Certificate entity is assigned to the Gateway entity as Certificate Authority.",
      method: "HEAD",
      path: CERTIFICATE_AUTHORITY,
      operationId: "GatewayCertificateAuthority_GetEntityTag",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(
          certificateSchema,
          input,
          (p): Promise<EntityTag> =>
            client.gatewayCertificateAuthorityGetEntityTag(serviceScope(p), p.gatewayId, p.certificateId)
        ),
    },
    {
      name: "gateway_certificate_authority_get",
      description: "Get assigned Gateway Certificate Authority details.",
      method: "GET",
      path: CERTIFICATE_AUTHORITY,
      operationId: "GatewayCertificateAuthority_Get",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(
          certificateSchema,
          input,
          (p): Promise<GatewayCertificateAuthorityContract> =>
            client.gatewayCertificateAuthorityGet(serviceScope(p), p.gatewayId, p.certificateId)
        ),
    },
    {
      name: "gateway_certificate_authority_create_or_update",
      description: "Assign the Certificate entity to the Gateway entity as Certificate Authority.",
      method: "PUT",
      path: CERTIFICATE_AUTHORITY,
      operationId: "GatewayCertificateAuthority_CreateOrUpdate",
      inputSchema: certificateBodySchema,
      handler: (input) =>
        run(
          certificateBodySchema,
          input,
          (p): Promise<GatewayCertificateAuthorityContract> =>
            client.gatewayCertificateAuthorityCreateOrUpdate(
              serviceScope(p),
              p.gatewayId,
              p.certificateId,
              asCertificateAuthority(p.body),
              p.ifMatch
            )
        ),
    },
    {
      name: "gateway_certificate_authority_delete",
      description: "Remove the relationship between the Certificate Authority and the Gateway entity.",
      method: "DELETE",
      path: CERTIFICATE_AUTHORITY,
      operationId: "GatewayCertificateAuthority_Delete",
      inputSchema: certificateIfMatchSchema,
      handler: (input) =>
        runVoid(certificateIfMatchSchema, input, (p): Promise<void> =>
          client.gatewayCertificateAuthorityDelete(serviceScope(p), p.gatewayId, p.certificateId, p.ifMatch)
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
