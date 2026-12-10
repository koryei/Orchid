import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientSecretContract,
  type ClientOptions,
  type IdentityProviderContract,
  type IdentityProviderList,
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

/** Semantic MCP server exposing every operation of the Identity Provider service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-5";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const PROVIDER_PATH = `${SERVICE_BASE}/identityProviders/{identityProviderName}`;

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

const identityProviderNameSchema = z
  .string()
  .min(1)
  .max(20)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Identity Provider Type identifier, for example aad or facebook");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-12-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, sent as the If-Match header");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const serviceSchema = z.object(serviceFields).strict();

const identityProviderFields = {
  ...serviceFields,
  identityProviderName: identityProviderNameSchema,
};

const identityProviderSchema = z.object(identityProviderFields).strict();

const identityProviderPropertiesSchema = z
  .object({
    clientId: z.string().optional().describe("Client ID of the application in the external identity provider"),
    clientSecret: z.string().optional().describe("Client secret of the application in the external identity provider"),
    type: z
      .enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"])
      .optional()
      .describe("Identity Provider Type identifier"),
    allowedTenants: z.array(z.string()).optional().describe("List of Allowed Tenants when configuring Azure AD login"),
    authority: z.string().optional().describe("OpenID Connect discovery endpoint hostname for AAD or AAD B2C"),
    signupPolicyName: z.string().optional().describe("Signup Policy Name for AAD B2C"),
    signinPolicyName: z.string().optional().describe("Signin Policy Name for AAD B2C"),
    profileEditingPolicyName: z.string().optional().describe("Profile Editing Policy Name for AAD B2C"),
    passwordResetPolicyName: z.string().optional().describe("Password Reset Policy Name for AAD B2C"),
    signinTenant: z.string().optional().describe("Signin Tenant for AAD B2C"),
  })
  .strict();

const createSchema = z
  .object({
    ...identityProviderFields,
    body: z
      .object({ properties: identityProviderPropertiesSchema })
      .strict()
      .describe("Create parameters for the identity provider"),
    ifMatch: z.string().min(1).optional().describe("ETag of the entity for conditional creation"),
  })
  .strict();

const updateSchema = z
  .object({
    ...identityProviderFields,
    body: z
      .object({ properties: identityProviderPropertiesSchema })
      .strict()
      .describe("Update parameters for the identity provider"),
    ifMatch: ifMatchSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...identityProviderFields,
    ifMatch: ifMatchSchema,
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
      name: "identity_provider_list_by_service",
      description:
        "Lists a collection of Identity Provider configured in the specified API Management service instance from GET .../service/{serviceName}/identityProviders.",
      method: "GET",
      path: `${SERVICE_BASE}/identityProviders`,
      operationId: "IdentityProvider_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<IdentityProviderList> =>
          client.identityProviderListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the identity provider specified by its identifier via HEAD .../identityProviders/{identityProviderName}.",
      method: "HEAD",
      path: PROVIDER_PATH,
      operationId: "IdentityProvider_GetEntityTag",
      inputSchema: identityProviderSchema,
      handler: (input) =>
        run(identityProviderSchema, input, async (parsed) =>
          client.identityProviderGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_get",
      description:
        "Gets the configuration details of the identity provider configured in the specified service instance from GET .../identityProviders/{identityProviderName}.",
      method: "GET",
      path: PROVIDER_PATH,
      operationId: "IdentityProvider_Get",
      inputSchema: identityProviderSchema,
      handler: (input) =>
        run(identityProviderSchema, input, async (parsed): Promise<IdentityProviderContract> =>
          client.identityProviderGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_create_or_update",
      description:
        "Creates or updates the identity provider configuration with PUT .../identityProviders/{identityProviderName}.",
      method: "PUT",
      path: PROVIDER_PATH,
      operationId: "IdentityProvider_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<IdentityProviderContract> =>
          client.identityProviderCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
              body: parsed.body,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_update",
      description:
        "Updates an existing identity provider configuration with PATCH .../identityProviders/{identityProviderName}.",
      method: "PATCH",
      path: PROVIDER_PATH,
      operationId: "IdentityProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<IdentityProviderContract> =>
          client.identityProviderUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
              body: parsed.body,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_delete",
      description:
        "Deletes the specified identity provider configuration with DELETE .../identityProviders/{identityProviderName}.",
      method: "DELETE",
      path: PROVIDER_PATH,
      operationId: "IdentityProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.identityProviderDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "identity_provider_list_secrets",
      description:
        "Gets the client secret details of the identity provider via POST .../identityProviders/{identityProviderName}/listSecrets.",
      method: "POST",
      path: `${PROVIDER_PATH}/listSecrets`,
      operationId: "IdentityProvider_ListSecrets",
      inputSchema: identityProviderSchema,
      handler: (input) =>
        run(identityProviderSchema, input, async (parsed): Promise<ClientSecretContract> =>
          client.identityProviderListSecrets(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
            },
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
