import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ClientSecretContract,
  type IdentityProviderContract,
  type IdentityProviderList,
  type IdentityProviderType,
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

/** Semantic MCP server exposing every operation of the identity provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-4";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const IDENTITY_PROVIDER_ITEM = `${SERVICE_BASE}/identityProviders/{identityProviderName}`;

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
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Identity Provider type identifier (for example facebook, google, microsoft, twitter, aad, aadB2C)");

const ifMatchSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("ETag of the entity, used for optimistic concurrency control");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2022-04-01-preview)");

const providerTypeSchema = z
  .enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"])
  .describe("Identity Provider type identifier");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const serviceSchema = z.object(serviceFields).strict();

const itemFields = {
  ...serviceFields,
  identityProviderName: identityProviderNameSchema,
};

const itemSchema = z.object(itemFields).strict();

const mutateSchema = z
  .object({
    ...itemFields,
    ifMatch: ifMatchSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...itemFields,
    ifMatch: ifMatchSchema.optional(),
    clientId: z.string().min(1).describe("Client ID of the application in the external Identity Provider"),
    clientSecret: z.string().optional().describe("Client secret of the application in the external Identity Provider"),
    type: providerTypeSchema.optional(),
    allowedTenants: z.array(z.string()).optional().describe("List of allowed AAD tenants"),
    signupPolicyName: z.string().optional().describe("Signup policy name for aadB2C identity provider"),
    signinPolicyName: z.string().optional().describe("Signin policy name for aadB2C identity provider"),
    profileEditingPolicyName: z.string().optional().describe("Profile editing policy name for aadB2C identity provider"),
    passwordResetPolicyName: z.string().optional().describe("Password reset policy name for aadB2C identity provider"),
    authority: z.string().optional().describe("OpenID Connect discovery endpoint hostname for AAD or AAD B2C"),
  })
  .strict();

const updateSchema = z
  .object({
    ...itemFields,
    ifMatch: ifMatchSchema,
    clientId: z.string().min(1).optional(),
    clientSecret: z.string().optional(),
    type: providerTypeSchema.optional(),
    allowedTenants: z.array(z.string()).optional(),
    signupPolicyName: z.string().optional(),
    signinPolicyName: z.string().optional(),
    profileEditingPolicyName: z.string().optional(),
    passwordResetPolicyName: z.string().optional(),
    authority: z.string().optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "null" }] };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "identity_provider_list_by_service",
      description:
        "Lists a collection of Identity Providers configured in the specified API Management service instance from GET .../service/{serviceName}/identityProviders.",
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
        "Gets the entity state (Etag) version of the identity provider from HEAD .../identityProviders/{identityProviderName}; the ETag header value is returned.",
      method: "HEAD",
      path: IDENTITY_PROVIDER_ITEM,
      operationId: "IdentityProvider_GetEntityTag",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<string> => {
          const etag = await client.identityProviderGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return etag ?? "";
        }),
    },
    {
      name: "identity_provider_get",
      description:
        "Gets the configuration details of the identity provider from GET .../identityProviders/{identityProviderName}.",
      method: "GET",
      path: IDENTITY_PROVIDER_ITEM,
      operationId: "IdentityProvider_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<IdentityProviderContract> =>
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
        "Creates or updates the identity provider configuration via PUT .../identityProviders/{identityProviderName}, optionally honouring an If-Match entity tag.",
      method: "PUT",
      path: IDENTITY_PROVIDER_ITEM,
      operationId: "IdentityProvider_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<IdentityProviderContract> =>
          client.identityProviderCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
              ifMatch: parsed.ifMatch,
              body: {
                clientId: parsed.clientId,
                clientSecret: parsed.clientSecret,
                type: parsed.type as IdentityProviderType | undefined,
                allowedTenants: parsed.allowedTenants,
                signupPolicyName: parsed.signupPolicyName,
                signinPolicyName: parsed.signinPolicyName,
                profileEditingPolicyName: parsed.profileEditingPolicyName,
                passwordResetPolicyName: parsed.passwordResetPolicyName,
                authority: parsed.authority,
              },
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_update",
      description:
        "Updates an existing identity provider configuration via PATCH .../identityProviders/{identityProviderName} using the required If-Match entity tag.",
      method: "PATCH",
      path: IDENTITY_PROVIDER_ITEM,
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
              ifMatch: parsed.ifMatch,
              body: {
                clientId: parsed.clientId,
                clientSecret: parsed.clientSecret,
                type: parsed.type as IdentityProviderType | undefined,
                allowedTenants: parsed.allowedTenants,
                signupPolicyName: parsed.signupPolicyName,
                signinPolicyName: parsed.signinPolicyName,
                profileEditingPolicyName: parsed.profileEditingPolicyName,
                passwordResetPolicyName: parsed.passwordResetPolicyName,
                authority: parsed.authority,
              },
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "identity_provider_delete",
      description:
        "Deletes the specified identity provider configuration via DELETE .../identityProviders/{identityProviderName} using the required If-Match entity tag.",
      method: "DELETE",
      path: IDENTITY_PROVIDER_ITEM,
      operationId: "IdentityProvider_Delete",
      inputSchema: mutateSchema,
      handler: (input) =>
        run(mutateSchema, input, async (parsed): Promise<null> => {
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
          return null;
        }),
    },
    {
      name: "identity_provider_list_secrets",
      description:
        "Gets the client secret details of the identity provider via POST .../identityProviders/{identityProviderName}/listSecrets.",
      method: "POST",
      path: `${IDENTITY_PROVIDER_ITEM}/listSecrets`,
      operationId: "IdentityProvider_ListSecrets",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<ClientSecretContract> =>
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
