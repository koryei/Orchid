import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redact,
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

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-32";
const SERVER_VERSION = "0.0.2";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const GATEWAY_BASE = `${SERVICE_BASE}/gateways/{gatewayId}`;
const HOSTNAME_BASE = `${GATEWAY_BASE}/hostnameConfigurations/{hcId}`;
const API_BASE = `${GATEWAY_BASE}/apis/{apiId}`;
const CERTIFICATE_BASE = `${GATEWAY_BASE}/certificateAuthorities/{certificateId}`;

/** Longest free-form text accepted by any MCP input field (DoS guard). */
export const MAX_FIELD_CHARS = 1024;

/** Deepest structure inspected for pollution keys before a stack blow-up (DoS guard). */
export const MAX_INSPECT_DEPTH = 64;

/** Keys that would rewrite an object prototype if copied through. */
const POLLUTING_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Iteratively detect prototype-pollution keys or absurdly deep input.
 *
 * Iterative and depth-capped so a hostile payload cannot exhaust the stack,
 * and never touches the inherited prototype chain (only own entries).
 */
export function hasPollutingKeys(value: unknown): boolean {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      return false;
    }
    const { node, depth } = current;
    if (depth > MAX_INSPECT_DEPTH) {
      return true;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    const entries = Array.isArray(node)
      ? (node as readonly unknown[]).map((entry) => ["", entry] as const)
      : Object.entries(node as Record<string, unknown>);
    for (const [key, entry] of entries) {
      if (POLLUTING_KEYS.has(key)) {
        return true;
      }
      stack.push({ node: entry, depth: depth + 1 });
    }
  }
  return false;
}

/** Bounded, anchored identifier schema: linear-time regex only, never unbounded input. */
function identifier(max: number, pattern: RegExp, description: string): z.ZodString {
  return z.string().min(1).max(max).regex(pattern).describe(description);
}

const subscriptionIdSchema = identifier(
  256,
  /^[0-9a-zA-Z._-]+$/,
  "Subscription credentials which uniquely identify Microsoft Azure subscription"
);

const resourceGroupNameSchema = identifier(90, /^[0-9a-zA-Z._()-]+$/, "The name of the resource group");

const serviceNameSchema = identifier(
  50,
  /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/,
  "The name of the API Management service"
);

const gatewayIdSchema = identifier(
  80,
  /^[a-zA-Z0-9-._]+$/,
  "Gateway entity identifier. Must be unique in the current API Management service instance"
);

const hostnameConfigurationIdSchema = identifier(
  80,
  /^[a-zA-Z0-9-._]+$/,
  "Gateway hostname configuration identifier"
);

const apiIdSchema = identifier(80, /^[a-zA-Z0-9-._]+$/, "API revision identifier or API identifier");

const certificateIdSchema = identifier(
  80,
  /^[a-zA-Z0-9-._]+$/,
  "Identifier of the certificate entity"
);

const apiVersionSchema = identifier(64, /^[0-9a-zA-Z.-]+$/, "Client API version override").optional();

const ifMatchSchema = z
  .string()
  .min(1)
  .max(256)
  .refine((value) => !/[\r\n\0]/.test(value), "ETag must not contain control characters")
  .optional()
  .describe("ETag of the entity, required for conditional updates and deletes");

const filterSchema = z
  .string()
  .min(1)
  .max(MAX_FIELD_CHARS)
  .refine((value) => !/[\r\n\0]/.test(value), "Filter must not contain control characters")
  .optional()
  .describe("OData filter expression");

const topSchema = z.number().int().min(1).max(10_000).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).max(10_000_000).optional().describe("Number of records to skip");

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

const pagingFields = {
  $filter: filterSchema,
  $top: topSchema,
  $skip: skipSchema,
};

const gatewayListSchema = z.object({ ...serviceFields, ...pagingFields }).strict();
const gatewaySchema = z.object(gatewayFields).strict();
const gatewayWriteSchema = z.object({ ...gatewayFields, ifMatch: ifMatchSchema }).strict();
const hostnameConfigurationListSchema = z.object({ ...gatewayFields, ...pagingFields }).strict();
const hostnameConfigurationSchema = z
  .object({ ...gatewayFields, hcId: hostnameConfigurationIdSchema })
  .strict();
const hostnameConfigurationWriteSchema = z
  .object({ ...gatewayFields, hcId: hostnameConfigurationIdSchema, ifMatch: ifMatchSchema })
  .strict();
const gatewayApiListSchema = z.object({ ...gatewayFields, ...pagingFields }).strict();
const gatewayApiSchema = z.object({ ...gatewayFields, apiId: apiIdSchema }).strict();
const gatewayApiWriteSchema = z
  .object({ ...gatewayFields, apiId: apiIdSchema, ifMatch: ifMatchSchema })
  .strict();
const certificateAuthorityListSchema = z.object({ ...gatewayFields, ...pagingFields }).strict();
const certificateAuthoritySchema = z
  .object({ ...gatewayFields, certificateId: certificateIdSchema })
  .strict();
const certificateAuthorityWriteSchema = z
  .object({ ...gatewayFields, certificateId: certificateIdSchema, ifMatch: ifMatchSchema })
  .strict();

const boundedText = z.string().min(1).max(MAX_FIELD_CHARS);

const locationDataSchema = z
  .object({
    name: boundedText.describe("Azure region name"),
    city: boundedText.optional().describe("City name"),
    district: boundedText.optional().describe("District name"),
    countryOrRegion: boundedText.optional().describe("Country or region name"),
  })
  .strict();

const gatewayBodySchema = z
  .object({
    properties: z
      .object({
        description: boundedText.optional().describe("Gateway description"),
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
        hostname: boundedText.optional().describe("Hostname value"),
        certificateId: boundedText.optional().describe("Certificate identifier"),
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
      .object({ provisioningState: boundedText.optional().describe("Provisioning state") })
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
    expiry: boundedText.describe("Token expiry in ISO 8601 format"),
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
  return { content: [{ type: "text", text: text ?? "ok" }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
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
  if (hasPollutingKeys(input)) {
    return errorResult(new Error("Rejected prototype-polluting or excessively nested input"));
  }
  const checked = schema.safeParse(input);
  if (!checked.success) {
    return errorResult(new Error(checked.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(checked.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Parameters shared by every service-scoped tool invocation. */
interface ServiceInput {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
}

/** Parameters addressing one gateway. */
interface GatewayInput extends ServiceInput {
  gatewayId: string;
  ifMatch?: string;
}

function serviceOf(input: ServiceInput): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
} {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

function gatewayOf(input: GatewayInput): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  gatewayId: string;
} {
  return { ...serviceOf(input), gatewayId: input.gatewayId };
}

function optionsOf(input: { apiVersion?: string; ifMatch?: string }): {
  apiVersion?: string;
  ifMatch?: string;
} {
  return { apiVersion: input.apiVersion, ifMatch: input.ifMatch };
}

/** Declarative MCP tool descriptor before it is bound to a client. */
interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly invoke: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>;
}

function bind<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  spec: ToolSpec<Schema>
): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) =>
      run(spec.inputSchema, input, async (parsed) => spec.invoke(client, parsed)),
  };
}

const gatewayCreateSchema = gatewayWriteSchema.extend({ body: gatewayBodySchema }).strict();
const hostnameCreateSchema = hostnameConfigurationWriteSchema
  .extend({ body: hostnameConfigurationBodySchema })
  .strict();
const gatewayApiCreateSchema = gatewayApiWriteSchema.extend({ body: associationBodySchema }).strict();
const certificateCreateSchema = certificateAuthorityWriteSchema
  .extend({ body: certificateAuthorityBodySchema })
  .strict();

/** Every MCP tool: one per OpenAPI operation, in spec order. */
const TOOL_SPECS: readonly ToolSpec<z.ZodTypeAny>[] = [
  {
    name: "gateway_list_by_service",
    description:
      "Lists a collection of gateways registered with the API Management service from GET .../service/{serviceName}/gateways, optionally filtered and paged.",
    method: "GET",
    path: `${SERVICE_BASE}/gateways`,
    operationId: "Gateway_ListByService",
    inputSchema: gatewayListSchema,
    invoke: (client, parsed: z.infer<typeof gatewayListSchema>) =>
      client.gatewayListByService(
        {
          ...serviceOf(parsed),
          $filter: parsed.$filter,
          $top: parsed.$top,
          $skip: parsed.$skip,
        },
        { apiVersion: parsed.apiVersion }
      ),
  },
  {
    name: "gateway_get_entity_tag",
    description: "Gets the entity state (ETag) version of a gateway from HEAD .../gateways/{gatewayId}.",
    method: "HEAD",
    path: GATEWAY_BASE,
    operationId: "Gateway_GetEntityTag",
    inputSchema: gatewaySchema,
    invoke: (client, parsed: z.infer<typeof gatewaySchema>) =>
      client.gatewayGetEntityTag(gatewayOf(parsed), { apiVersion: parsed.apiVersion }),
  },
  {
    name: "gateway_get",
    description: "Gets the details of a gateway from GET .../gateways/{gatewayId}.",
    method: "GET",
    path: GATEWAY_BASE,
    operationId: "Gateway_Get",
    inputSchema: gatewaySchema,
    invoke: (client, parsed: z.infer<typeof gatewaySchema>) =>
      client.gatewayGet(gatewayOf(parsed), { apiVersion: parsed.apiVersion }),
  },
  {
    name: "gateway_create_or_update",
    description: "Creates or updates a gateway with PUT .../gateways/{gatewayId}.",
    method: "PUT",
    path: GATEWAY_BASE,
    operationId: "Gateway_CreateOrUpdate",
    inputSchema: gatewayCreateSchema,
    invoke: (client, parsed: z.infer<typeof gatewayCreateSchema>) =>
      client.gatewayCreateOrUpdate(gatewayOf(parsed), parsed.body, optionsOf(parsed)),
  },
  {
    name: "gateway_update",
    description: "Updates the details of a gateway with PATCH .../gateways/{gatewayId}.",
    method: "PATCH",
    path: GATEWAY_BASE,
    operationId: "Gateway_Update",
    inputSchema: gatewayCreateSchema,
    invoke: (client, parsed: z.infer<typeof gatewayCreateSchema>) =>
      client.gatewayUpdate(gatewayOf(parsed), parsed.body, optionsOf(parsed)),
  },
  {
    name: "gateway_delete",
    description: "Deletes a gateway with DELETE .../gateways/{gatewayId}.",
    method: "DELETE",
    path: GATEWAY_BASE,
    operationId: "Gateway_Delete",
    inputSchema: gatewayWriteSchema,
    invoke: async (client, parsed: z.infer<typeof gatewayWriteSchema>) => {
      await client.gatewayDelete(gatewayOf(parsed), optionsOf(parsed));
      return "deleted";
    },
  },
  {
    name: "gateway_list_keys",
    description: "Retrieves gateway keys from POST .../gateways/{gatewayId}/listKeys.",
    method: "POST",
    path: `${GATEWAY_BASE}/listKeys`,
    operationId: "Gateway_ListKeys",
    inputSchema: gatewayListKeysSchema,
    invoke: (client, parsed: z.infer<typeof gatewayListKeysSchema>) =>
      client.gatewayListKeys(gatewayOf(parsed), { apiVersion: parsed.apiVersion }),
  },
  {
    name: "gateway_regenerate_key",
    description: "Regenerates a gateway key with POST .../gateways/{gatewayId}/regenerateKey.",
    method: "POST",
    path: `${GATEWAY_BASE}/regenerateKey`,
    operationId: "Gateway_RegenerateKey",
    inputSchema: gatewayRegenerateKeySchema,
    invoke: async (client, parsed: z.infer<typeof gatewayRegenerateKeySchema>) => {
      const body: GatewayKeyRegenerationRequestContract = { keyType: parsed.body.keyType };
      await client.gatewayRegenerateKey(gatewayOf(parsed), body, { apiVersion: parsed.apiVersion });
      return "regenerated";
    },
  },
  {
    name: "gateway_generate_token",
    description:
      "Gets the shared access authorization token for a gateway from POST .../gateways/{gatewayId}/generateToken.",
    method: "POST",
    path: `${GATEWAY_BASE}/generateToken`,
    operationId: "Gateway_GenerateToken",
    inputSchema: gatewayGenerateTokenSchema,
    invoke: (client, parsed: z.infer<typeof gatewayGenerateTokenSchema>) => {
      const body: GatewayTokenRequestContract = {
        keyType: parsed.body.keyType,
        expiry: parsed.body.expiry,
      };
      return client.gatewayGenerateToken(gatewayOf(parsed), body, { apiVersion: parsed.apiVersion });
    },
  },
  {
    name: "gateway_hostname_configuration_list_by_service",
    description:
      "Lists hostname configurations for a gateway from GET .../gateways/{gatewayId}/hostnameConfigurations.",
    method: "GET",
    path: `${GATEWAY_BASE}/hostnameConfigurations`,
    operationId: "GatewayHostnameConfiguration_ListByService",
    inputSchema: hostnameConfigurationListSchema,
    invoke: (client, parsed: z.infer<typeof hostnameConfigurationListSchema>) =>
      client.gatewayHostnameConfigurationListByService(
        {
          ...gatewayOf(parsed),
          $filter: parsed.$filter,
          $top: parsed.$top,
          $skip: parsed.$skip,
        },
        { apiVersion: parsed.apiVersion }
      ),
  },
  {
    name: "gateway_hostname_configuration_get_entity_tag",
    description:
      "Checks that a hostname configuration exists and returns its ETag from HEAD .../hostnameConfigurations/{hcId}.",
    method: "HEAD",
    path: HOSTNAME_BASE,
    operationId: "GatewayHostnameConfiguration_GetEntityTag",
    inputSchema: hostnameConfigurationSchema,
    invoke: (client, parsed: z.infer<typeof hostnameConfigurationSchema>) =>
      client.gatewayHostnameConfigurationGetEntityTag(
        { ...gatewayOf(parsed), hcId: parsed.hcId },
        { apiVersion: parsed.apiVersion }
      ),
  },
  {
    name: "gateway_hostname_configuration_get",
    description: "Gets a hostname configuration from GET .../hostnameConfigurations/{hcId}.",
    method: "GET",
    path: HOSTNAME_BASE,
    operationId: "GatewayHostnameConfiguration_Get",
    inputSchema: hostnameConfigurationSchema,
    invoke: (client, parsed: z.infer<typeof hostnameConfigurationSchema>) =>
      client.gatewayHostnameConfigurationGet(
        { ...gatewayOf(parsed), hcId: parsed.hcId },
        { apiVersion: parsed.apiVersion }
      ),
  },
  {
    name: "gateway_hostname_configuration_create_or_update",
    description: "Creates or updates a hostname configuration with PUT .../hostnameConfigurations/{hcId}.",
    method: "PUT",
    path: HOSTNAME_BASE,
    operationId: "GatewayHostnameConfiguration_CreateOrUpdate",
    inputSchema: hostnameCreateSchema,
    invoke: (client, parsed: z.infer<typeof hostnameCreateSchema>) =>
      client.gatewayHostnameConfigurationCreateOrUpdate(
        { ...gatewayOf(parsed), hcId: parsed.hcId },
        parsed.body,
        optionsOf(parsed)
      ),
  },
  {
    name: "gateway_hostname_configuration_delete",
    description: "Deletes a hostname configuration with DELETE .../hostnameConfigurations/{hcId}.",
    method: "DELETE",
    path: HOSTNAME_BASE,
    operationId: "GatewayHostnameConfiguration_Delete",
    inputSchema: hostnameConfigurationWriteSchema,
    invoke: async (client, parsed: z.infer<typeof hostnameConfigurationWriteSchema>) => {
      await client.gatewayHostnameConfigurationDelete(
        { ...gatewayOf(parsed), hcId: parsed.hcId },
        optionsOf(parsed)
      );
      return "deleted";
    },
  },
  {
    name: "gateway_api_list_by_service",
    description: "Lists the APIs associated with a gateway from GET .../gateways/{gatewayId}/apis.",
    method: "GET",
    path: `${GATEWAY_BASE}/apis`,
    operationId: "GatewayApi_ListByService",
    inputSchema: gatewayApiListSchema,
    invoke: (client, parsed: z.infer<typeof gatewayApiListSchema>) =>
      client.gatewayApiListByService(
        { ...gatewayOf(parsed), $filter: parsed.$filter, $top: parsed.$top, $skip: parsed.$skip },
        { apiVersion: parsed.apiVersion }
      ),
  },
  {
    name: "gateway_api_get_entity_tag",
    description: "Checks that an API is associated with a gateway from HEAD .../apis/{apiId}.",
    method: "HEAD",
    path: API_BASE,
    operationId: "GatewayApi_GetEntityTag",
    inputSchema: gatewayApiSchema,
    invoke: (client, parsed: z.infer<typeof gatewayApiSchema>) =>
      client.gatewayApiGetEntityTag(
        { ...gatewayOf(parsed), apiId: parsed.apiId },
        { apiVersion: parsed.apiVersion }
      ),
  },
  {
    name: "gateway_api_create_or_update",
    description: "Adds an API to a gateway with PUT .../apis/{apiId}.",
    method: "PUT",
    path: API_BASE,
    operationId: "GatewayApi_CreateOrUpdate",
    inputSchema: gatewayApiCreateSchema,
    invoke: (client, parsed: z.infer<typeof gatewayApiCreateSchema>) => {
      const body: AssociationContract = parsed.body;
      return client.gatewayApiCreateOrUpdate(
        { ...gatewayOf(parsed), apiId: parsed.apiId },
        body,
        optionsOf(parsed)
      );
    },
  },
  {
    name: "gateway_api_delete",
    description: "Deletes an API from a gateway with DELETE .../apis/{apiId}.",
    method: "DELETE",
    path: API_BASE,
    operationId: "GatewayApi_Delete",
    inputSchema: gatewayApiWriteSchema,
    invoke: async (client, parsed: z.infer<typeof gatewayApiWriteSchema>) => {
      await client.gatewayApiDelete({ ...gatewayOf(parsed), apiId: parsed.apiId }, optionsOf(parsed));
      return "deleted";
    },
  },
  {
    name: "gateway_certificate_authority_list_by_service",
    description:
      "Lists certificate authorities for a gateway from GET .../gateways/{gatewayId}/certificateAuthorities.",
    method: "GET",
    path: `${GATEWAY_BASE}/certificateAuthorities`,
    operationId: "GatewayCertificateAuthority_ListByService",
    inputSchema: certificateAuthorityListSchema,
    invoke: (client, parsed: z.infer<typeof certificateAuthorityListSchema>) =>
      client.gatewayCertificateAuthorityListByService(
        { ...gatewayOf(parsed), $filter: parsed.$filter, $top: parsed.$top, $skip: parsed.$skip },
        { apiVersion: parsed.apiVersion }
      ),
  },
  {
    name: "gateway_certificate_authority_get_entity_tag",
    description:
      "Checks whether a certificate is assigned to a gateway from HEAD .../certificateAuthorities/{certificateId}.",
    method: "HEAD",
    path: CERTIFICATE_BASE,
    operationId: "GatewayCertificateAuthority_GetEntityTag",
    inputSchema: certificateAuthoritySchema,
    invoke: (client, parsed: z.infer<typeof certificateAuthoritySchema>) =>
      client.gatewayCertificateAuthorityGetEntityTag(
        { ...gatewayOf(parsed), certificateId: parsed.certificateId },
        { apiVersion: parsed.apiVersion }
      ),
  },
  {
    name: "gateway_certificate_authority_get",
    description:
      "Gets an assigned certificate authority from GET .../certificateAuthorities/{certificateId}.",
    method: "GET",
    path: CERTIFICATE_BASE,
    operationId: "GatewayCertificateAuthority_Get",
    inputSchema: certificateAuthoritySchema,
    invoke: (client, parsed: z.infer<typeof certificateAuthoritySchema>) =>
      client.gatewayCertificateAuthorityGet(
        { ...gatewayOf(parsed), certificateId: parsed.certificateId },
        { apiVersion: parsed.apiVersion }
      ),
  },
  {
    name: "gateway_certificate_authority_create_or_update",
    description:
      "Assigns a certificate authority to a gateway with PUT .../certificateAuthorities/{certificateId}.",
    method: "PUT",
    path: CERTIFICATE_BASE,
    operationId: "GatewayCertificateAuthority_CreateOrUpdate",
    inputSchema: certificateCreateSchema,
    invoke: (client, parsed: z.infer<typeof certificateCreateSchema>) =>
      client.gatewayCertificateAuthorityCreateOrUpdate(
        { ...gatewayOf(parsed), certificateId: parsed.certificateId },
        parsed.body,
        optionsOf(parsed)
      ),
  },
  {
    name: "gateway_certificate_authority_delete",
    description:
      "Removes a certificate authority from a gateway with DELETE .../certificateAuthorities/{certificateId}.",
    method: "DELETE",
    path: CERTIFICATE_BASE,
    operationId: "GatewayCertificateAuthority_Delete",
    inputSchema: certificateAuthorityWriteSchema,
    invoke: async (client, parsed: z.infer<typeof certificateAuthorityWriteSchema>) => {
      await client.gatewayCertificateAuthorityDelete(
        { ...gatewayOf(parsed), certificateId: parsed.certificateId },
        optionsOf(parsed)
      );
      return "deleted";
    },
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => bind(client, spec));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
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
