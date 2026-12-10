import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationAccessPolicyPath,
  type AuthorizationPath,
  type AuthorizationProviderPath,
  type ClientOptions,
  type JsonBody,
  type ServicePath,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-12";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDER_PATH = `${SERVICE_PATH}/authorizationProviders/{authorizationProviderId}`;
const AUTHORIZATION_PATH = `${PROVIDER_PATH}/authorizations/{authorizationId}`;
const ACCESS_POLICY_PATH = `${AUTHORIZATION_PATH}/accessPolicies/{authorizationAccessPolicyId}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Azure subscription identifier (GUID) that owns the API Management service");
const resourceGroupName = z.string().min(1).describe("Resource group containing the service");
const serviceName = z.string().min(1).describe("API Management service instance name");
const authorizationProviderId = z.string().min(1).describe("Authorization provider identifier");
const authorizationId = z.string().min(1).describe("Authorization identifier");
const authorizationAccessPolicyId = z
  .string()
  .min(1)
  .describe("Authorization access policy identifier");
const ifMatch = z
  .string()
  .min(1)
  .optional()
  .describe("ETag for optimistic concurrency, sent as the If-Match header");
const filter = z.string().min(1).optional().describe("OData $filter expression");
const top = z.number().int().nonnegative().optional().describe("OData $top page size");
const skip = z.number().int().nonnegative().optional().describe("OData $skip offset");
const requestBody = z
  .record(z.unknown())
  .describe("JSON request body matching the OpenAPI contract for this operation");

const serviceFields = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const providerFields = { ...serviceFields, authorizationProviderId };
const authorizationFields = { ...providerFields, authorizationId };
const accessPolicyFields = { ...authorizationFields, authorizationAccessPolicyId };

const servicePathSchema = z.object(serviceFields).strict();
const providerPathSchema = z.object(providerFields).strict();
const authorizationPathSchema = z.object(authorizationFields).strict();
const accessPolicyPathSchema = z.object(accessPolicyFields).strict();

const providerListSchema = z
  .object({ ...serviceFields, filter, top, skip })
  .strict();
const providerItemSchema = z.object({ ...providerFields, ifMatch }).strict();
const providerGetSchema = z.object(providerFields).strict();
const providerCreateSchema = z
  .object({ ...providerFields, ifMatch, body: requestBody })
  .strict();
const authorizationListSchema = z
  .object({ ...providerFields, filter, top, skip })
  .strict();
const authorizationItemSchema = z.object({ ...authorizationFields, ifMatch }).strict();
const authorizationGetSchema = z.object(authorizationFields).strict();
const authorizationCreateSchema = z
  .object({ ...authorizationFields, ifMatch, body: requestBody })
  .strict();
const loginLinksSchema = z.object({ ...authorizationFields, body: requestBody }).strict();
const accessPolicyListSchema = z
  .object({ ...authorizationFields, filter, top, skip })
  .strict();
const accessPolicyItemSchema = z.object({ ...accessPolicyFields, ifMatch }).strict();
const accessPolicyGetSchema = z.object(accessPolicyFields).strict();
const accessPolicyCreateSchema = z
  .object({ ...accessPolicyFields, ifMatch, body: requestBody })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "OK" : typeof data === "string" ? data : JSON.stringify(data);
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

function servicePathOf(parsed: z.infer<typeof servicePathSchema>): ServicePath {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function providerPathOf(parsed: z.infer<typeof providerPathSchema>): AuthorizationProviderPath {
  return { ...servicePathOf(parsed), authorizationProviderId: parsed.authorizationProviderId };
}

function authorizationPathOf(parsed: z.infer<typeof authorizationPathSchema>): AuthorizationPath {
  return { ...providerPathOf(parsed), authorizationId: parsed.authorizationId };
}

function accessPolicyPathOf(
  parsed: z.infer<typeof accessPolicyPathSchema>
): AuthorizationAccessPolicyPath {
  return {
    ...authorizationPathOf(parsed),
    authorizationAccessPolicyId: parsed.authorizationAccessPolicyId,
  };
}

function listParamsOf(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

function bodyOf(parsed: { body: Readonly<Record<string, unknown>> }): JsonBody {
  return parsed.body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "authorization_provider_list_by_service",
      description:
        "List the authorization providers of an API Management service instance (AuthorizationProvider_ListByService).",
      method: "GET",
      path: `${SERVICE_PATH}/authorizationProviders`,
      operationId: "AuthorizationProvider_ListByService",
      inputSchema: providerListSchema,
      handler: (input) =>
        run(providerListSchema, input, async (parsed) =>
          client.authorizationProviderListByService(servicePathOf(parsed), listParamsOf(parsed))
        ),
    },
    {
      name: "authorization_provider_get",
      description:
        "Get one authorization provider by identifier (AuthorizationProvider_Get).",
      method: "GET",
      path: PROVIDER_PATH,
      operationId: "AuthorizationProvider_Get",
      inputSchema: providerGetSchema,
      handler: (input) =>
        run(providerGetSchema, input, async (parsed) =>
          client.authorizationProviderGet(providerPathOf(parsed))
        ),
    },
    {
      name: "authorization_provider_create_or_update",
      description:
        "Create or update an authorization provider (AuthorizationProvider_CreateOrUpdate).",
      method: "PUT",
      path: PROVIDER_PATH,
      operationId: "AuthorizationProvider_CreateOrUpdate",
      inputSchema: providerCreateSchema,
      handler: (input) =>
        run(providerCreateSchema, input, async (parsed) =>
          client.authorizationProviderCreateOrUpdate(providerPathOf(parsed), bodyOf(parsed), {
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "authorization_provider_delete",
      description: "Delete an authorization provider (AuthorizationProvider_Delete).",
      method: "DELETE",
      path: PROVIDER_PATH,
      operationId: "AuthorizationProvider_Delete",
      inputSchema: providerItemSchema,
      handler: (input) =>
        run(providerItemSchema, input, async (parsed) =>
          client.authorizationProviderDelete(providerPathOf(parsed), {
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "authorization_list_by_authorization_provider",
      description:
        "List the authorizations defined within an authorization provider (Authorization_ListByAuthorizationProvider).",
      method: "GET",
      path: `${PROVIDER_PATH}/authorizations`,
      operationId: "Authorization_ListByAuthorizationProvider",
      inputSchema: authorizationListSchema,
      handler: (input) =>
        run(authorizationListSchema, input, async (parsed) =>
          client.authorizationListByAuthorizationProvider(
            providerPathOf(parsed),
            listParamsOf(parsed)
          )
        ),
    },
    {
      name: "authorization_get",
      description: "Get one authorization by identifier (Authorization_Get).",
      method: "GET",
      path: AUTHORIZATION_PATH,
      operationId: "Authorization_Get",
      inputSchema: authorizationGetSchema,
      handler: (input) =>
        run(authorizationGetSchema, input, async (parsed) =>
          client.authorizationGet(authorizationPathOf(parsed))
        ),
    },
    {
      name: "authorization_create_or_update",
      description: "Create or update an authorization (Authorization_CreateOrUpdate).",
      method: "PUT",
      path: AUTHORIZATION_PATH,
      operationId: "Authorization_CreateOrUpdate",
      inputSchema: authorizationCreateSchema,
      handler: (input) =>
        run(authorizationCreateSchema, input, async (parsed) =>
          client.authorizationCreateOrUpdate(authorizationPathOf(parsed), bodyOf(parsed), {
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "authorization_delete",
      description: "Delete an authorization from its provider (Authorization_Delete).",
      method: "DELETE",
      path: AUTHORIZATION_PATH,
      operationId: "Authorization_Delete",
      inputSchema: authorizationItemSchema,
      handler: (input) =>
        run(authorizationItemSchema, input, async (parsed) =>
          client.authorizationDelete(authorizationPathOf(parsed), {
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "authorization_login_links_post",
      description:
        "Get the authorization login links for an authorization (AuthorizationLoginLinks_Post).",
      method: "POST",
      path: `${AUTHORIZATION_PATH}/getLoginLinks`,
      operationId: "AuthorizationLoginLinks_Post",
      inputSchema: loginLinksSchema,
      handler: (input) =>
        run(loginLinksSchema, input, async (parsed) =>
          client.authorizationLoginLinksPost(authorizationPathOf(parsed), bodyOf(parsed))
        ),
    },
    {
      name: "authorization_access_policy_list_by_authorization",
      description:
        "List the access policies of an authorization (AuthorizationAccessPolicy_ListByAuthorization).",
      method: "GET",
      path: `${AUTHORIZATION_PATH}/accessPolicies`,
      operationId: "AuthorizationAccessPolicy_ListByAuthorization",
      inputSchema: accessPolicyListSchema,
      handler: (input) =>
        run(accessPolicyListSchema, input, async (parsed) =>
          client.authorizationAccessPolicyListByAuthorization(
            authorizationPathOf(parsed),
            listParamsOf(parsed)
          )
        ),
    },
    {
      name: "authorization_access_policy_get",
      description:
        "Get one authorization access policy by identifier (AuthorizationAccessPolicy_Get).",
      method: "GET",
      path: ACCESS_POLICY_PATH,
      operationId: "AuthorizationAccessPolicy_Get",
      inputSchema: accessPolicyGetSchema,
      handler: (input) =>
        run(accessPolicyGetSchema, input, async (parsed) =>
          client.authorizationAccessPolicyGet(accessPolicyPathOf(parsed))
        ),
    },
    {
      name: "authorization_access_policy_create_or_update",
      description:
        "Create or update an authorization access policy (AuthorizationAccessPolicy_CreateOrUpdate).",
      method: "PUT",
      path: ACCESS_POLICY_PATH,
      operationId: "AuthorizationAccessPolicy_CreateOrUpdate",
      inputSchema: accessPolicyCreateSchema,
      handler: (input) =>
        run(accessPolicyCreateSchema, input, async (parsed) =>
          client.authorizationAccessPolicyCreateOrUpdate(
            accessPolicyPathOf(parsed),
            bodyOf(parsed),
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "authorization_access_policy_delete",
      description:
        "Delete an authorization access policy (AuthorizationAccessPolicy_Delete).",
      method: "DELETE",
      path: ACCESS_POLICY_PATH,
      operationId: "AuthorizationAccessPolicy_Delete",
      inputSchema: accessPolicyItemSchema,
      handler: (input) =>
        run(accessPolicyItemSchema, input, async (parsed) =>
          client.authorizationAccessPolicyDelete(accessPolicyPathOf(parsed), {
            ifMatch: parsed.ifMatch,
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
