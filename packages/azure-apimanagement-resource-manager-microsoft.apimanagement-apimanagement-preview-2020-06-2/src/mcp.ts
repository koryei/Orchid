import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IdentityProviderContract,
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
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-2";
const SERVER_VERSION = "2020-06-01-preview";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Azure resource group name");
const serviceName = z.string().min(1).describe("API Management service name");
const identityProviderName = z
  .string()
  .min(1)
  .describe("Identity provider name, e.g. aad, facebook, google, twitter, microsoft");
const apiVersion = z.string().min(1).optional().describe("Override the api-version query value");
const ifMatch = z.string().min(1).describe("ETag for optimistic concurrency (If-Match header)");

const scopeShape = { subscriptionId, resourceGroupName, serviceName };
const itemShape = { ...scopeShape, identityProviderName };

const propertiesSchema = z
  .object({
    type: z.string().optional(),
    clientId: z.string().optional(),
    clientSecret: z.string().optional(),
    allowedTenants: z.array(z.string()).optional(),
    authority: z.string().optional(),
    signupPolicyName: z.string().optional(),
    signinPolicyName: z.string().optional(),
    profileEditingPolicyName: z.string().optional(),
    passwordResetPolicyName: z.string().optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("OData filter expression"),
    top: z.number().int().nonnegative().optional().describe("Number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    apiVersion,
  })
  .strict();

const getSchema = z.object({ ...itemShape, apiVersion }).strict();

const createSchema = z
  .object({
    ...itemShape,
    ifMatch: z.string().min(1).optional().describe("Optional ETag (If-Match header)"),
    properties: propertiesSchema.describe("Identity provider configuration properties"),
    apiVersion,
  })
  .strict();

const updateSchema = z
  .object({
    ...itemShape,
    ifMatch,
    properties: propertiesSchema.describe("Identity provider configuration properties"),
    apiVersion,
  })
  .strict();

const deleteSchema = z.object({ ...itemShape, ifMatch, apiVersion }).strict();

const secretsSchema = z.object({ ...itemShape, apiVersion }).strict();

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
    return errorResult(new Error(`Invalid input: ${parsed.error.issues.map((i) => i.message).join(", ")}`));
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
        "List every identity provider configured on an API Management service (GET collection).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders",
      operationId: "IdentityProvider_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
          client.listIdentityProviders({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "identity_provider_get_entity_tag",
      description: "Read the ETag of one identity provider without a response body (HEAD).",
      method: "HEAD",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
      operationId: "IdentityProvider_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) => ({
          etag: await client.getIdentityProviderEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            identityProviderName: parsed.identityProviderName,
            apiVersion: parsed.apiVersion,
          }),
        })),
    },
    {
      name: "identity_provider_get",
      description: "Get the configuration details of one identity provider (GET item).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
      operationId: "IdentityProvider_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, (parsed) =>
          client.getIdentityProvider({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            identityProviderName: parsed.identityProviderName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "identity_provider_create_or_update",
      description: "Create or replace an identity provider configuration (PUT item).",
      method: "PUT",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
      operationId: "IdentityProvider_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed): Promise<IdentityProviderContract> =>
          client.createOrUpdateIdentityProvider({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            identityProviderName: parsed.identityProviderName,
            ifMatch: parsed.ifMatch,
            body: { properties: parsed.properties },
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "identity_provider_update",
      description: "Update an existing identity provider configuration (PATCH item, If-Match required).",
      method: "PATCH",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
      operationId: "IdentityProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed) =>
          client.updateIdentityProvider({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            identityProviderName: parsed.identityProviderName,
            ifMatch: parsed.ifMatch,
            body: { properties: parsed.properties },
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "identity_provider_delete",
      description: "Delete an identity provider configuration (DELETE item, If-Match required).",
      method: "DELETE",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
      operationId: "IdentityProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.deleteIdentityProvider({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            identityProviderName: parsed.identityProviderName,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true };
        }),
    },
    {
      name: "identity_provider_list_secrets",
      description: "Get the client secret of an identity provider (POST listSecrets).",
      method: "POST",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}/listSecrets",
      operationId: "IdentityProvider_ListSecrets",
      inputSchema: secretsSchema,
      handler: (input) =>
        run(secretsSchema, input, (parsed) =>
          client.listIdentityProviderSecrets({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            identityProviderName: parsed.identityProviderName,
            apiVersion: parsed.apiVersion,
          })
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

export type { ClientOptions };
