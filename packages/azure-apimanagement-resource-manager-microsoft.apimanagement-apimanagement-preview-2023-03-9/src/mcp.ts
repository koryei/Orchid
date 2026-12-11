import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationAccessPolicyCollection,
  type AuthorizationAccessPolicyContract,
  type AuthorizationCollection,
  type AuthorizationContract,
  type AuthorizationLoginResponseContract,
  type AuthorizationProviderCollection,
  type AuthorizationProviderContract,
} from "./client";
import {
  ACCESS_POLICIES_PATH,
  ACCESS_POLICY_PATH,
  AUTHORIZATIONS_PATH,
  AUTHORIZATION_PATH,
  CONSENT_CODE_PATH,
  INPUT_SCHEMAS,
  LOGIN_LINKS_PATH,
  PROVIDERS_PATH,
  PROVIDER_PATH,
} from "./schemas";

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

/** Semantic MCP server exposing every operation of the authorization provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-authorization-provider";
const SERVER_VERSION = "0.0.1";

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data ?? null) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

async function invoke<Schema extends z.ZodTypeAny, Out>(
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

const svc = (p: { subscriptionId: string; resourceGroupName: string; serviceName: string }): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
} => ({ subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, serviceName: p.serviceName });

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const s = INPUT_SCHEMAS;
  return [
    {
      name: "authorization_provider_list_by_service",
      description: "Lists a collection of authorization providers defined within a service instance.",
      method: "GET",
      path: PROVIDERS_PATH,
      operationId: "AuthorizationProvider_ListByService",
      inputSchema: s.authorization_provider_list_by_service,
      handler: (input) =>
        invoke(s.authorization_provider_list_by_service, input, (p): Promise<AuthorizationProviderCollection> =>
          client.authorizationProviderListByService(
            { ...svc(p), filter: p.filter, top: p.top, skip: p.skip },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "authorization_provider_get",
      description: "Gets the details of the authorization provider specified by its identifier.",
      method: "GET",
      path: PROVIDER_PATH,
      operationId: "AuthorizationProvider_Get",
      inputSchema: s.authorization_provider_get,
      handler: (input) =>
        invoke(s.authorization_provider_get, input, (p): Promise<AuthorizationProviderContract> =>
          client.authorizationProviderGet(
            { ...svc(p), authorizationProviderId: p.authorizationProviderId },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "authorization_provider_create_or_update",
      description: "Creates or updates an authorization provider.",
      method: "PUT",
      path: PROVIDER_PATH,
      operationId: "AuthorizationProvider_CreateOrUpdate",
      inputSchema: s.authorization_provider_create_or_update,
      handler: (input) =>
        invoke(s.authorization_provider_create_or_update, input, (p): Promise<AuthorizationProviderContract> =>
          client.authorizationProviderCreateOrUpdate(
            { ...svc(p), authorizationProviderId: p.authorizationProviderId, body: p.body, ifMatch: p.ifMatch },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "authorization_provider_delete",
      description: "Deletes a specific authorization provider from the service instance.",
      method: "DELETE",
      path: PROVIDER_PATH,
      operationId: "AuthorizationProvider_Delete",
      inputSchema: s.authorization_provider_delete,
      handler: (input) =>
        invoke(s.authorization_provider_delete, input, async (p): Promise<{ deleted: true }> => {
          await client.authorizationProviderDelete(
            { ...svc(p), authorizationProviderId: p.authorizationProviderId, ifMatch: p.ifMatch },
            { apiVersion: p.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "authorization_list_by_authorization_provider",
      description: "Lists a collection of authorizations defined within an authorization provider.",
      method: "GET",
      path: AUTHORIZATIONS_PATH,
      operationId: "Authorization_ListByAuthorizationProvider",
      inputSchema: s.authorization_list_by_authorization_provider,
      handler: (input) =>
        invoke(s.authorization_list_by_authorization_provider, input, (p): Promise<AuthorizationCollection> =>
          client.authorizationListByAuthorizationProvider(
            {
              ...svc(p),
              authorizationProviderId: p.authorizationProviderId,
              filter: p.filter,
              top: p.top,
              skip: p.skip,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "authorization_get",
      description: "Gets the details of the authorization specified by its identifier.",
      method: "GET",
      path: AUTHORIZATION_PATH,
      operationId: "Authorization_Get",
      inputSchema: s.authorization_get,
      handler: (input) =>
        invoke(s.authorization_get, input, (p): Promise<AuthorizationContract> =>
          client.authorizationGet(
            { ...svc(p), authorizationProviderId: p.authorizationProviderId, authorizationId: p.authorizationId },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "authorization_create_or_update",
      description: "Creates or updates an authorization.",
      method: "PUT",
      path: AUTHORIZATION_PATH,
      operationId: "Authorization_CreateOrUpdate",
      inputSchema: s.authorization_create_or_update,
      handler: (input) =>
        invoke(s.authorization_create_or_update, input, (p): Promise<AuthorizationContract> =>
          client.authorizationCreateOrUpdate(
            {
              ...svc(p),
              authorizationProviderId: p.authorizationProviderId,
              authorizationId: p.authorizationId,
              body: p.body,
              ifMatch: p.ifMatch,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "authorization_delete",
      description: "Deletes a specific authorization from the authorization provider.",
      method: "DELETE",
      path: AUTHORIZATION_PATH,
      operationId: "Authorization_Delete",
      inputSchema: s.authorization_delete,
      handler: (input) =>
        invoke(s.authorization_delete, input, async (p): Promise<{ deleted: true }> => {
          await client.authorizationDelete(
            {
              ...svc(p),
              authorizationProviderId: p.authorizationProviderId,
              authorizationId: p.authorizationId,
              ifMatch: p.ifMatch,
            },
            { apiVersion: p.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "authorization_login_links_post",
      description: "Gets authorization login links.",
      method: "POST",
      path: LOGIN_LINKS_PATH,
      operationId: "AuthorizationLoginLinks_Post",
      inputSchema: s.authorization_login_links_post,
      handler: (input) =>
        invoke(s.authorization_login_links_post, input, (p): Promise<AuthorizationLoginResponseContract> =>
          client.authorizationLoginLinksPost(
            {
              ...svc(p),
              authorizationProviderId: p.authorizationProviderId,
              authorizationId: p.authorizationId,
              body: p.body,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "authorization_confirm_consent_code",
      description: "Confirms a valid consent code to suppress the authorizations anti-phishing page.",
      method: "POST",
      path: CONSENT_CODE_PATH,
      operationId: "Authorization_ConfirmConsentCode",
      inputSchema: s.authorization_confirm_consent_code,
      handler: (input) =>
        invoke(s.authorization_confirm_consent_code, input, async (p): Promise<{ confirmed: true }> => {
          await client.authorizationConfirmConsentCode(
            {
              ...svc(p),
              authorizationProviderId: p.authorizationProviderId,
              authorizationId: p.authorizationId,
              body: p.body,
            },
            { apiVersion: p.apiVersion }
          );
          return { confirmed: true };
        }),
    },
    {
      name: "authorization_access_policy_list_by_authorization",
      description: "Lists a collection of authorization access policies defined within an authorization.",
      method: "GET",
      path: ACCESS_POLICIES_PATH,
      operationId: "AuthorizationAccessPolicy_ListByAuthorization",
      inputSchema: s.authorization_access_policy_list_by_authorization,
      handler: (input) =>
        invoke(
          s.authorization_access_policy_list_by_authorization,
          input,
          (p): Promise<AuthorizationAccessPolicyCollection> =>
            client.authorizationAccessPolicyListByAuthorization(
              {
                ...svc(p),
                authorizationProviderId: p.authorizationProviderId,
                authorizationId: p.authorizationId,
                filter: p.filter,
                top: p.top,
                skip: p.skip,
              },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "authorization_access_policy_get",
      description: "Gets the details of the authorization access policy specified by its identifier.",
      method: "GET",
      path: ACCESS_POLICY_PATH,
      operationId: "AuthorizationAccessPolicy_Get",
      inputSchema: s.authorization_access_policy_get,
      handler: (input) =>
        invoke(s.authorization_access_policy_get, input, (p): Promise<AuthorizationAccessPolicyContract> =>
          client.authorizationAccessPolicyGet(
            {
              ...svc(p),
              authorizationProviderId: p.authorizationProviderId,
              authorizationId: p.authorizationId,
              authorizationAccessPolicyId: p.authorizationAccessPolicyId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "authorization_access_policy_create_or_update",
      description: "Creates or updates an authorization access policy.",
      method: "PUT",
      path: ACCESS_POLICY_PATH,
      operationId: "AuthorizationAccessPolicy_CreateOrUpdate",
      inputSchema: s.authorization_access_policy_create_or_update,
      handler: (input) =>
        invoke(
          s.authorization_access_policy_create_or_update,
          input,
          (p): Promise<AuthorizationAccessPolicyContract> =>
            client.authorizationAccessPolicyCreateOrUpdate(
              {
                ...svc(p),
                authorizationProviderId: p.authorizationProviderId,
                authorizationId: p.authorizationId,
                authorizationAccessPolicyId: p.authorizationAccessPolicyId,
                body: p.body,
                ifMatch: p.ifMatch,
              },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "authorization_access_policy_delete",
      description: "Deletes a specific access policy from the authorization.",
      method: "DELETE",
      path: ACCESS_POLICY_PATH,
      operationId: "AuthorizationAccessPolicy_Delete",
      inputSchema: s.authorization_access_policy_delete,
      handler: (input) =>
        invoke(s.authorization_access_policy_delete, input, async (p): Promise<{ deleted: true }> => {
          await client.authorizationAccessPolicyDelete(
            {
              ...svc(p),
              authorizationProviderId: p.authorizationProviderId,
              authorizationId: p.authorizationId,
              authorizationAccessPolicyId: p.authorizationAccessPolicyId,
              ifMatch: p.ifMatch,
            },
            { apiVersion: p.apiVersion }
          );
          return { deleted: true };
        }),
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
