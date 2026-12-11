import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonObject,
} from "./client";

/** Recursive JSON value used for ARM request bodies. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

const jsonValue: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(jsonValue),
  ])
);

const jsonObjectSchema = z.record(jsonValue);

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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-7";
const SERVER_VERSION = "0.0.1";

const subscriptionIdParam = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id (falls back to the client default)");
const resourceGroupNameParam = z.string().min(1).describe("Azure resource group name");
const serviceNameParam = z.string().min(1).describe("API Management service instance name");
const providerIdParam = z.string().min(1).describe("Authorization provider identifier");
const authorizationIdParam = z.string().min(1).describe("Authorization identifier");
const accessPolicyIdParam = z.string().min(1).describe("Authorization access policy identifier");
const ifMatchParam = z.string().min(1).describe("ETag for optimistic concurrency");
const filterParam = z.string().min(1).optional().describe("OData $filter expression");
const topParam = z.number().int().positive().optional().describe("OData $top page size");
const skipParam = z.number().int().nonnegative().optional().describe("OData $skip offset");

const servicePathShape = {
  subscriptionId: subscriptionIdParam,
  resourceGroupName: resourceGroupNameParam,
  serviceName: serviceNameParam,
};
const providerPathShape = { ...servicePathShape, authorizationProviderId: providerIdParam };
const authorizationPathShape = { ...providerPathShape, authorizationId: authorizationIdParam };
const accessPolicyPathShape = { ...authorizationPathShape, authorizationAccessPolicyId: accessPolicyIdParam };
const listQueryShape = { filter: filterParam, top: topParam, skip: skipParam };

function endpoint(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation id: ${operationId}`);
  }
  return found;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "ok";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool<Schema> {
  const spec = endpoint(config.operationId);
  return {
    name: config.name,
    description: config.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "authorization_provider_list_by_service",
      description:
        "Lists the authorization providers defined in an API Management service instance.",
      operationId: "AuthorizationProvider_ListByService",
      inputSchema: z.object({ ...servicePathShape, ...listQueryShape }).strict(),
      execute: async (input) =>
        client.listAuthorizationProviders({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          filter: input.filter,
          top: input.top,
          skip: input.skip,
        }),
    }),
    defineTool({
      name: "authorization_provider_get",
      description: "Gets one authorization provider by its identifier.",
      operationId: "AuthorizationProvider_Get",
      inputSchema: z.object(providerPathShape).strict(),
      execute: async (input) =>
        client.getAuthorizationProvider({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
        }),
    }),
    defineTool({
      name: "authorization_provider_create_or_update",
      description: "Creates or updates an authorization provider.",
      operationId: "AuthorizationProvider_CreateOrUpdate",
      inputSchema: z
        .object({
          ...providerPathShape,
          ifMatch: ifMatchParam.optional(),
          body: jsonObjectSchema.describe("AuthorizationProviderContract payload"),
        })
        .strict(),
      execute: async (input) =>
        client.createOrUpdateAuthorizationProvider({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          ifMatch: input.ifMatch,
          body: input.body as JsonObject,
        }),
    }),
    defineTool({
      name: "authorization_provider_delete",
      description: "Deletes an authorization provider from the service instance.",
      operationId: "AuthorizationProvider_Delete",
      inputSchema: z.object({ ...providerPathShape, ifMatch: ifMatchParam }).strict(),
      execute: async (input) =>
        client.deleteAuthorizationProvider({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          ifMatch: input.ifMatch,
        }),
    }),
    defineTool({
      name: "authorization_list_by_authorization_provider",
      description: "Lists the authorizations defined inside an authorization provider.",
      operationId: "Authorization_ListByAuthorizationProvider",
      inputSchema: z.object({ ...providerPathShape, ...listQueryShape }).strict(),
      execute: async (input) =>
        client.listAuthorizations({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          filter: input.filter,
          top: input.top,
          skip: input.skip,
        }),
    }),
    defineTool({
      name: "authorization_get",
      description: "Gets one authorization by its identifier.",
      operationId: "Authorization_Get",
      inputSchema: z.object(authorizationPathShape).strict(),
      execute: async (input) =>
        client.getAuthorization({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          authorizationId: input.authorizationId,
        }),
    }),
    defineTool({
      name: "authorization_create_or_update",
      description: "Creates or updates an authorization inside an authorization provider.",
      operationId: "Authorization_CreateOrUpdate",
      inputSchema: z
        .object({
          ...authorizationPathShape,
          ifMatch: ifMatchParam.optional(),
          body: jsonObjectSchema.describe("AuthorizationContract payload"),
        })
        .strict(),
      execute: async (input) =>
        client.createOrUpdateAuthorization({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          authorizationId: input.authorizationId,
          ifMatch: input.ifMatch,
          body: input.body as JsonObject,
        }),
    }),
    defineTool({
      name: "authorization_delete",
      description: "Deletes an authorization from the authorization provider.",
      operationId: "Authorization_Delete",
      inputSchema: z.object({ ...authorizationPathShape, ifMatch: ifMatchParam }).strict(),
      execute: async (input) =>
        client.deleteAuthorization({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          authorizationId: input.authorizationId,
          ifMatch: input.ifMatch,
        }),
    }),
    defineTool({
      name: "authorization_login_links_post",
      description: "Gets the login links for an authorization.",
      operationId: "AuthorizationLoginLinks_Post",
      inputSchema: z
        .object({
          ...authorizationPathShape,
          body: jsonObjectSchema.describe("AuthorizationLoginRequestContract payload"),
        })
        .strict(),
      execute: async (input) =>
        client.postAuthorizationLoginLinks({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          authorizationId: input.authorizationId,
          body: input.body as JsonObject,
        }),
    }),
    defineTool({
      name: "authorization_confirm_consent_code",
      description: "Confirms a valid consent code to suppress the authorizations anti-phishing page.",
      operationId: "Authorization_ConfirmConsentCode",
      inputSchema: z
        .object({
          ...authorizationPathShape,
          body: jsonObjectSchema.describe("AuthorizationConfirmConsentCodeRequestContract payload"),
        })
        .strict(),
      execute: async (input) =>
        client.confirmConsentCode({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          authorizationId: input.authorizationId,
          body: input.body as JsonObject,
        }),
    }),
    defineTool({
      name: "authorization_access_policy_list_by_authorization",
      description: "Lists the authorization access policies defined within an authorization.",
      operationId: "AuthorizationAccessPolicy_ListByAuthorization",
      inputSchema: z.object({ ...authorizationPathShape, ...listQueryShape }).strict(),
      execute: async (input) =>
        client.listAuthorizationAccessPolicies({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          authorizationId: input.authorizationId,
          filter: input.filter,
          top: input.top,
          skip: input.skip,
        }),
    }),
    defineTool({
      name: "authorization_access_policy_get",
      description: "Gets one authorization access policy by its identifier.",
      operationId: "AuthorizationAccessPolicy_Get",
      inputSchema: z.object(accessPolicyPathShape).strict(),
      execute: async (input) =>
        client.getAuthorizationAccessPolicy({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          authorizationId: input.authorizationId,
          authorizationAccessPolicyId: input.authorizationAccessPolicyId,
        }),
    }),
    defineTool({
      name: "authorization_access_policy_create_or_update",
      description: "Creates or updates an authorization access policy.",
      operationId: "AuthorizationAccessPolicy_CreateOrUpdate",
      inputSchema: z
        .object({
          ...accessPolicyPathShape,
          ifMatch: ifMatchParam.optional(),
          body: jsonObjectSchema.describe("AuthorizationAccessPolicyContract payload"),
        })
        .strict(),
      execute: async (input) =>
        client.createOrUpdateAuthorizationAccessPolicy({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          authorizationId: input.authorizationId,
          authorizationAccessPolicyId: input.authorizationAccessPolicyId,
          ifMatch: input.ifMatch,
          body: input.body as JsonObject,
        }),
    }),
    defineTool({
      name: "authorization_access_policy_delete",
      description: "Deletes an access policy from the authorization.",
      operationId: "AuthorizationAccessPolicy_Delete",
      inputSchema: z.object({ ...accessPolicyPathShape, ifMatch: ifMatchParam }).strict(),
      execute: async (input) =>
        client.deleteAuthorizationAccessPolicy({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          authorizationProviderId: input.authorizationProviderId,
          authorizationId: input.authorizationId,
          authorizationAccessPolicyId: input.authorizationAccessPolicyId,
          ifMatch: input.ifMatch,
        }),
    }),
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
