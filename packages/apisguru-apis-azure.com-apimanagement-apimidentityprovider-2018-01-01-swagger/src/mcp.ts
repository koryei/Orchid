import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the Identity Provider resource provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimidentityprovider-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const COLLECTION_PATH = `${SERVICE_BASE}/identityProviders`;
const ENTITY_PATH = `${COLLECTION_PATH}/{identityProviderName}`;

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
  .enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"])
  .describe("Identity Provider Type identifier");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-01-01)");

const ifMatchSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^\r\n]*$/)
  .describe("ETag of the Entity, or * for unconditional update");

const providerTypeSchema = z.enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"]);

const baseParametersSchema = z
  .object({
    allowedTenants: z
      .array(z.string().min(1))
      .max(32)
      .optional()
      .describe("List of Allowed Tenants when configuring Azure Active Directory login"),
    passwordResetPolicyName: z.string().min(1).optional().describe("Password Reset Policy Name (AAD B2C only)"),
    profileEditingPolicyName: z
      .string()
      .min(1)
      .optional()
      .describe("Profile Editing Policy Name (AAD B2C only)"),
    signinPolicyName: z.string().min(1).optional().describe("Signin Policy Name (AAD B2C only)"),
    signupPolicyName: z.string().min(1).optional().describe("Signup Policy Name (AAD B2C only)"),
    type: providerTypeSchema.optional().describe("Identity Provider Type identifier"),
  })
  .strict();

const contractPropertiesSchema = baseParametersSchema
  .extend({
    clientId: z.string().min(1).describe("Client Id of the Application in the external Identity Provider"),
    clientSecret: z.string().min(1).describe("Client secret of the Application in the external Identity Provider"),
  })
  .strict()
  .describe("Identity Provider contract properties");

const contractSchema = z
  .object({
    properties: contractPropertiesSchema,
  })
  .strict()
  .describe("Identity Provider details");

const updatePropertiesSchema = baseParametersSchema
  .extend({
    clientId: z.string().min(1).optional().describe("Client Id of the Application in the external Identity Provider"),
    clientSecret: z
      .string()
      .min(1)
      .optional()
      .describe("Client secret of the Application in the external Identity Provider"),
  })
  .strict()
  .describe("Parameters supplied to the Update Identity Provider operation");

const updateParametersSchema = z
  .object({
    properties: updatePropertiesSchema.optional(),
  })
  .strict()
  .describe("Parameters supplied to update Identity Provider");

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const entitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    identityProviderName: identityProviderNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    identityProviderName: identityProviderNameSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    identityProviderName: identityProviderNameSchema,
    ifMatch: ifMatchSchema,
    body: updateParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const upsertSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    identityProviderName: identityProviderNameSchema,
    ifMatch: ifMatchSchema.optional(),
    body: contractSchema,
    apiVersion: apiVersionSchema,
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
      description: "Lists a collection of Identity Provider configured in the specified service instance.",
      method: "GET",
      path: COLLECTION_PATH,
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
      name: "identity_provider_delete",
      description: "Deletes the specified identity provider configuration.",
      method: "DELETE",
      path: ENTITY_PATH,
      operationId: "IdentityProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: true }> => {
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
      name: "identity_provider_get",
      description: "Gets the configuration details of the identity Provider configured in specified service instance.",
      method: "GET",
      path: ENTITY_PATH,
      operationId: "IdentityProvider_Get",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<IdentityProviderContract> =>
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
      name: "identity_provider_get_entity_tag",
      description: "Gets the entity state (Etag) version of the identityProvider specified by its identifier.",
      method: "HEAD",
      path: ENTITY_PATH,
      operationId: "IdentityProvider_GetEntityTag",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<EntityTagResult> =>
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
      name: "identity_provider_update",
      description: "Updates an existing IdentityProvider configuration.",
      method: "PATCH",
      path: ENTITY_PATH,
      operationId: "IdentityProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ updated: true }> => {
          await client.identityProviderUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true };
        }),
    },
    {
      name: "identity_provider_create_or_update",
      description: "Creates or Updates the IdentityProvider configuration.",
      method: "PUT",
      path: ENTITY_PATH,
      operationId: "IdentityProvider_CreateOrUpdate",
      inputSchema: upsertSchema,
      handler: (input) =>
        run(upsertSchema, input, async (parsed): Promise<IdentityProviderContract> =>
          client.identityProviderCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              identityProviderName: parsed.identityProviderName,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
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
