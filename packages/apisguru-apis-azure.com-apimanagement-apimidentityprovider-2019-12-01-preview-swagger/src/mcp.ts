import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientSecretContract,
  type IdentityProviderContract,
  type IdentityProviderDetails,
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

/** Semantic MCP server exposing every operation of the Identity Provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimidentityprovider-2019-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const DEFAULT_API_VERSION = "2019-12-01-preview";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const identityProviderNameSchema = z
  .enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"])
  .describe("Identity Provider Type identifier.");
const ifMatchSchema = z
  .string()
  .min(1)
  .describe(
    'ETag of the Entity. It should match the current entity state from the GET response header or be "*" for an unconditional operation.'
  );
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe(`Version of the API to be used with the client request (default ${DEFAULT_API_VERSION}).`);

const serviceShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const identityProviderShape = {
  ...serviceShape,
  identityProviderName: identityProviderNameSchema,
};

const basePropertiesShape = {
  allowedTenants: z
    .array(z.string())
    .max(32)
    .optional()
    .describe("List of Allowed Tenants when configuring Azure Active Directory login."),
  authority: z
    .string()
    .optional()
    .describe("OpenID Connect discovery endpoint hostname for AAD or AAD B2C."),
  passwordResetPolicyName: z
    .string()
    .min(1)
    .optional()
    .describe("Password Reset Policy Name. Only applies to AAD B2C Identity Provider."),
  profileEditingPolicyName: z
    .string()
    .min(1)
    .optional()
    .describe("Profile Editing Policy Name. Only applies to AAD B2C Identity Provider."),
  signinPolicyName: z
    .string()
    .min(1)
    .optional()
    .describe("Signin Policy Name. Only applies to AAD B2C Identity Provider."),
  signinTenant: z
    .string()
    .optional()
    .describe("The TenantId to use instead of Common when logging into Active Directory."),
  signupPolicyName: z
    .string()
    .min(1)
    .optional()
    .describe("Signup Policy Name. Only applies to AAD B2C Identity Provider."),
  type: identityProviderNameSchema.optional(),
};

const identityProviderContractSchema = z
  .object({
    ...basePropertiesShape,
    clientId: z.string().min(1).describe("Client Id of the Application in the external Identity Provider."),
    clientSecret: z
      .string()
      .min(1)
      .describe("Client secret of the Application in external Identity Provider."),
  })
  .strict();

const identityProviderUpdateSchema = z
  .object({
    ...basePropertiesShape,
    clientId: z
      .string()
      .min(1)
      .optional()
      .describe("Client Id of the Application in the external Identity Provider."),
    clientSecret: z
      .string()
      .min(1)
      .optional()
      .describe("Client secret of the Application in external Identity Provider."),
  })
  .strict();

const listSchema = z.object(serviceShape).strict();
const getSchema = z.object(identityProviderShape).strict();
const getEntityTagSchema = z.object(identityProviderShape).strict();
const listSecretsSchema = z.object(identityProviderShape).strict();
const deleteSchema = z.object({ ...identityProviderShape, ifMatch: ifMatchSchema }).strict();
const updateSchema = z
  .object({ ...identityProviderShape, ifMatch: ifMatchSchema, parameters: identityProviderUpdateSchema })
  .strict();
const createOrUpdateSchema = z
  .object({
    ...identityProviderShape,
    ifMatch: ifMatchSchema.optional(),
    parameters: identityProviderContractSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: JSON.stringify({ ok: true }) }] };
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

function serviceParams(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_identity_provider_list_by_service",
      description:
        "Lists a collection of Identity Providers configured in the specified Azure API Management service instance.",
      ...endpoint("IdentityProvider_ListByService"),
      operationId: "IdentityProvider_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<IdentityProviderList> =>
            client.listIdentityProviders(serviceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_management_identity_provider_delete",
      description: "Deletes the specified identity provider configuration.",
      ...endpoint("IdentityProvider_Delete"),
      operationId: "IdentityProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.deleteIdentityProvider(
            {
              ...serviceParams(parsed),
              identityProviderName: parsed.identityProviderName,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "api_management_identity_provider_get",
      description:
        "Gets the configuration details of the identity Provider configured in specified service instance.",
      ...endpoint("IdentityProvider_Get"),
      operationId: "IdentityProvider_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.getIdentityProvider(
            { ...serviceParams(parsed), identityProviderName: parsed.identityProviderName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_identity_provider_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the identityProvider specified by its identifier.",
      ...endpoint("IdentityProvider_GetEntityTag"),
      operationId: "IdentityProvider_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed) =>
          client.getIdentityProviderEntityTag(
            { ...serviceParams(parsed), identityProviderName: parsed.identityProviderName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_identity_provider_update",
      description: "Updates an existing IdentityProvider configuration.",
      ...endpoint("IdentityProvider_Update"),
      operationId: "IdentityProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) => {
          const parameters: IdentityProviderUpdateParameters = parsed.parameters;
          await client.updateIdentityProvider(
            {
              ...serviceParams(parsed),
              identityProviderName: parsed.identityProviderName,
              ifMatch: parsed.ifMatch,
              parameters,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "api_management_identity_provider_create_or_update",
      description: "Creates or Updates the IdentityProvider configuration.",
      ...endpoint("IdentityProvider_CreateOrUpdate"),
      operationId: "IdentityProvider_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<IdentityProviderDetails | undefined> => {
            const parameters: IdentityProviderContract = parsed.parameters;
            return client.createOrUpdateIdentityProvider(
              {
                ...serviceParams(parsed),
                identityProviderName: parsed.identityProviderName,
                ifMatch: parsed.ifMatch,
                parameters,
              },
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "api_management_identity_provider_list_secrets",
      description: "Gets the client secret details of the Identity Provider.",
      ...endpoint("IdentityProvider_ListSecrets"),
      operationId: "IdentityProvider_ListSecrets",
      inputSchema: listSecretsSchema,
      handler: (input) =>
        run(
          listSecretsSchema,
          input,
          async (parsed): Promise<ClientSecretContract> =>
            client.listIdentityProviderSecrets(
              { ...serviceParams(parsed), identityProviderName: parsed.identityProviderName },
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
