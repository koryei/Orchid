import { z } from "zod";
import {
  ApiManagementClient,
  ApiError,
  type ClientSecretContract,
  type IdentityProviderContract,
  type IdentityProviderCreateContract,
  type IdentityProviderList,
  type IdentityProviderUpdateParameters,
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

/** Semantic MCP server exposing every Identity Provider operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-5";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDER_PATH = `${SERVICE_PATH}/identityProviders/{identityProviderName}`;

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The resource group name.");
const serviceNameSchema = z.string().min(1).describe("The API Management service name.");
const identityProviderNameSchema = z
  .string()
  .min(1)
  .describe("Identity provider name, e.g. aad, aadB2C, facebook, google, microsoft, twitter.");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const refShape = { ...scopeShape, identityProviderName: identityProviderNameSchema };

const listProvidersSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("OData filter expression."),
    top: z.number().int().positive().optional().describe("Number of records to return."),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip."),
  })
  .strict();

const getEntityTagSchema = z.object({ ...refShape }).strict();
const getProviderSchema = z.object({ ...refShape }).strict();

const identityProviderCreateSchema: z.ZodType<IdentityProviderCreateContract> = z
  .object({
    clientId: z.string().min(1).describe("Client ID of the identity provider."),
    clientSecret: z.string().optional().describe("Client secret of the identity provider."),
    identityProviderType: z.string().min(1).describe("Identity provider type, e.g. aad."),
    allowedTenants: z.array(z.string()).optional().describe("Allowed Azure AD tenants."),
    authority: z.string().optional().describe("OpenID Connect discovery endpoint hostname."),
    signinTenant: z.string().optional().describe("Tenant used for sign-in."),
    passwordResetPolicyName: z.string().optional().describe("Password reset policy name."),
    profileEditingPolicyName: z.string().optional().describe("Profile editing policy name."),
    signinPolicyName: z.string().optional().describe("Sign-in policy name."),
    signupPolicyName: z.string().optional().describe("Sign-up policy name."),
  })
  .strict();

const identityProviderUpdateSchema: z.ZodType<IdentityProviderUpdateParameters> = z
  .object({
    clientId: z.string().optional().describe("Client ID of the identity provider."),
    clientSecret: z.string().optional().describe("Client secret of the identity provider."),
    allowedTenants: z.array(z.string()).optional().describe("Allowed Azure AD tenants."),
    authority: z.string().optional().describe("OpenID Connect discovery endpoint hostname."),
    signinTenant: z.string().optional().describe("Tenant used for sign-in."),
    passwordResetPolicyName: z.string().optional().describe("Password reset policy name."),
    profileEditingPolicyName: z.string().optional().describe("Profile editing policy name."),
    signinPolicyName: z.string().optional().describe("Sign-in policy name."),
    signupPolicyName: z.string().optional().describe("Sign-up policy name."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...refShape,
    ifMatch: z.string().optional().describe("ETag validator sent as If-Match."),
    body: identityProviderCreateSchema.describe("Create parameters."),
  })
  .strict();

const updateSchema = z
  .object({
    ...refShape,
    ifMatch: z.string().min(1).describe("ETag validator sent as If-Match (required)."),
    body: identityProviderUpdateSchema.describe("Update parameters."),
  })
  .strict();

const deleteSchema = z
  .object({
    ...refShape,
    ifMatch: z.string().min(1).describe("ETag validator sent as If-Match (required)."),
  })
  .strict();

const listSecretsSchema = z.object({ ...refShape }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return [
    {
      name: "identity_provider_list_by_service",
      description: "Lists the identity providers configured in the API Management service instance.",
      method: "GET",
      path: `${SERVICE_PATH}/identityProviders`,
      operationId: "IdentityProvider_ListByService",
      inputSchema: listProvidersSchema,
      handler: (input) =>
        run(
          listProvidersSchema,
          input,
          async (parsed): Promise<IdentityProviderList> =>
            client.listIdentityProviders(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
              },
              { filter: parsed.filter, top: parsed.top, skip: parsed.skip }
            )
        ),
    },
    {
      name: "identity_provider_get_entity_tag",
      description: "Gets the entity state (ETag) version of the identity provider.",
      method: "HEAD",
      path: PROVIDER_PATH,
      operationId: "IdentityProvider_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed): Promise<string | null> =>
          client.getEntityTag(parsed)
        ),
    },
    {
      name: "identity_provider_get",
      description: "Gets the configuration details of the identity provider.",
      method: "GET",
      path: PROVIDER_PATH,
      operationId: "IdentityProvider_Get",
      inputSchema: getProviderSchema,
      handler: (input) =>
        run(
          getProviderSchema,
          input,
          async (parsed): Promise<IdentityProviderContract> => client.getIdentityProvider(parsed)
        ),
    },
    {
      name: "identity_provider_create_or_update",
      description: "Creates or updates the identity provider configuration.",
      method: "PUT",
      path: PROVIDER_PATH,
      operationId: "IdentityProvider_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<IdentityProviderContract> =>
            client.createOrUpdateIdentityProvider(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                identityProviderName: parsed.identityProviderName,
              },
              parsed.body,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "identity_provider_update",
      description: "Updates an existing identity provider configuration.",
      method: "PATCH",
      path: PROVIDER_PATH,
      operationId: "IdentityProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<IdentityProviderContract> =>
            client.updateIdentityProvider(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                identityProviderName: parsed.identityProviderName,
              },
              parsed.body,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "identity_provider_delete",
      description: "Deletes the identity provider configuration.",
      method: "DELETE",
      path: PROVIDER_PATH,
      operationId: "IdentityProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<null> => {
          await client.deleteIdentityProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
            },
            { ifMatch: parsed.ifMatch }
          );
          return null;
        }),
    },
    {
      name: "identity_provider_list_secrets",
      description: "Gets the client secret details of the identity provider.",
      method: "POST",
      path: `${PROVIDER_PATH}/listSecrets`,
      operationId: "IdentityProvider_ListSecrets",
      inputSchema: listSecretsSchema,
      handler: (input) =>
        run(
          listSecretsSchema,
          input,
          async (parsed): Promise<ClientSecretContract> => client.listIdentityProviderSecrets(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());
